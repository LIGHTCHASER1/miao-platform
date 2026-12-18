import {marked} from "/marked.js";
import DOMPurify from "/purify.js";

const $ = id => document.getElementById(id);
const paths = {
  plus:"M12 5v14M5 12h14",
  database:"M4 6c0-5 16-5 16 0s-16 5-16 0v12c0 5 16 5 16 0V6M4 12c0 5 16 5 16 0",
  layers:"m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5",
  server:"M5 4h14q2 0 2 2v3q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM5 14h14q2 0 2 2v2q0 2-2 2H5q-2 0-2-2v-2q0-2 2-2ZM7 7.5h1M7 17h1",
  chevron:"m10 6 6 6-6 6",down:"m6 9 6 6 6-6", up:"M12 20V4m-7 7 7-7 7 7",
  panel:"M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM9 4v16",
  paperclip:"m20 12-8 8A6 6 0 0 1 3.5 11.5l9-9a4 4 0 0 1 5.7 5.7l-9 9a2 2 0 0 1-2.8-2.8l8-8",
  sliders:"M3 7h5m4 0h9M3 17h9m4 0h5M8 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0m4 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  close:"m6 6 12 12M6 18 18 6",arrow:"M6 18 18 6M7 6h11v11",
  file:"M14 3H6q-2 0-2 2v14q0 2 2 2h12q2 0 2-2V9l-6-6v6h6M8 13h8m-8 4h5",
  headset:"M3 15v-3a9 9 0 1 1 18 0v5q0 4-5 4h-3M3 12h4v6H5q-2 0-2-2zM21 12h-4v6h3",
  tags:"M3 4v7l9 9a2 2 0 0 0 3 0l5-5a2 2 0 0 0 0-3l-9-9H4q-1 0-1 1ZM8 7a1 1 0 1 1 0 2 1 1 0 1 1 0-2",
  logic:"M5 5h8M9 1v8m6-4h6M4 15l6 6m0-6-6 6m11-5h6m-6 4h6",
  check:"m4 12 5 5 11-11",chat:"M5 4h14q2 0 2 2v10q0 2-2 2H9l-6 4V6q0-2 2-2Z",
  copy:"M9 8h10q1 0 1 1v11H9zM5 16H4V4h11v1",download:"M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"
};
function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("viewBox","0 0 24 24");
  svg.setAttribute("aria-hidden","true");
  const path = document.createElementNS(svg.namespaceURI,"path");
  path.setAttribute("d",paths[name]);
  svg.append(path);
  return svg;
}
document.querySelectorAll("[data-icon]").forEach(i => i.replaceWith(icon(i.dataset.icon)));
function element(tag, className="", text="") {
  const el=document.createElement(tag);
  el.className=className;
  el.textContent=text;
  return el;
}
function button(label, glyph, action, cls="") {
  const el=element("button",cls);
  el.type="button";
  if (glyph) el.append(icon(glyph));
  el.append(element("span","",label));
  el.onclick=action;
  return el;
}

function drawArt() {
  const canvas=$("art"), w=canvas.clientWidth, h=canvas.clientHeight;
  if (!w || !h) return;
  const dpr=Math.min(devicePixelRatio,2);
  canvas.width=w*dpr; canvas.height=h*dpr;
  const ctx=canvas.getContext("2d");
  ctx.scale(dpr,dpr);
  ctx.translate(w/2,h/2);
  const r=h*.295;
  const halo=ctx.createRadialGradient(0,0,r*.35,0,0,r*1.65);
  halo.addColorStop(0,"#d8cdff85");halo.addColorStop(1,"#eee8ff00");
  ctx.fillStyle=halo;ctx.fillRect(-w/2,-h/2,w,h);
  for(let j=0;j<19;j++){
    const u=(j-9)/9;
    for(let x=-w/2;x<w/2;x+=4){
      const t=x/w, fade=Math.pow(Math.cos(t*Math.PI),2);
      const y=h*(.095*Math.sin(13*t+u*.95)+.08*Math.sin(23*t-u*.7)+u*.102)*fade;
      const a=(.25+.35*fade)*fade*(1-Math.abs(u)*.55)*Math.min(1,Math.max(0,(Math.abs(x)-r*.7)/(r*.6)));
      ctx.fillStyle="rgba(128,104,233,"+a+")";ctx.beginPath();ctx.arc(x,y,.76,0,Math.PI*2);ctx.fill();
    }
  }
  ctx.rotate(-.45);
  for(let i=0;i<48;i++) {
    const t=i/48*Math.PI*2;
    const grad=ctx.createLinearGradient(-r,-r,r,r);
    grad.addColorStop(0,"rgba(68,128,253,.53)");grad.addColorStop(.52,"rgba(107,65,235,.56)");grad.addColorStop(1,"rgba(183,92,242,.53)");
    ctx.strokeStyle=grad;ctx.lineWidth=.95;ctx.beginPath();
    for(let j=0;j<=165;j++){
      const a=j/165*Math.PI*2;
      const radius=r*(.725+.21*Math.cos(3*a+t)+.065*Math.sin(2*a-t));
      const x=radius*Math.cos(a)+r*.095*Math.sin(t*2);
      const y=radius*Math.sin(a)+r*.11*Math.cos(t);
      ctx.lineTo(x,y);
    }
    ctx.closePath();ctx.stroke();
  }
}
new ResizeObserver(drawArt).observe($("art"));
let studies=null;
async function loadStudies(){
  studies=await (await fetch("/api/cases")).json();
  for(const [id,glyph,title] of [["transfer","headset","转账未到账，该追问谁？"],["verify","logic","算式能执行，为什么还错？"],["peak","tags","高峰用车为何总被低估？"]]){
    const c=studies.cases.find(t=>t.id===id);
    const card=element("button","example"),row=element("div","row"),tile=element("span","tile");
    tile.append(icon(glyph));row.append(tile,icon("arrow"));
    card.append(row,element("strong","",title),element("small","",studies.sources[c.source].dataset+" · "+c.metric+" "+c.flagged+"/"+c.n));
    card.onclick=()=>{if(!busy){attach(null);useCase(c,true);}};
    $("examples").append(card);
  }
  const sample=studies.cases.find(t=>t.id===params.get("case"));
  if(sample&&!busy&&!chatId&&!input.value){useCase(sample,true,Number(params.get("row")));history.replaceState(null,"","/");}
}
function useCase(c,prefill,row){
  const caseRow=c.samples.find(s=>s.row===row)?.row;
  setMode("auto");research={caseId:c.id,caseRow,route:c.route};
  $("context").hidden=false;
  $("contextTitle").textContent=studies.sources[c.source].dataset+" · "+c.title+" · "+c.n+" 条评测"+(caseRow?" · #"+caseRow:"");
  if(prefill){
    input.value=c.question+" 请根据公开基线设计一个新实验，说明数据切分、对照与失败条件。";
    resize();input.focus();
  }
}
import {preview,allSteps,routeLabel} from "/proposal.js";
const modes={auto:"自动选择",harness:"Harness",sft:"SFT",rl:"RL"};
const skillNames={"delivery-architecture":"交付架构 · 组件与产线","evidence-map":"证据链 · 路线复核","data-audit":"数据诊断",harness:"Harness · 智能体开发",sft:"SFT · 监督微调",rl:"RL · 强化学习",serving:"Serving · 推理部署"};
let library={chats:[],datasets:[],skills:[]}, chatId=null, mode="auto", attachment=null, busy=false;
let lastStatus={online:false,storage:false}, activeRequest=null;
let research=null,scope=null;
function pin(s,p){
  research=s?{sceneId:s.id,ref:p.id,route:s.route}:null;
  $("context").hidden=!s;
  $("contextTitle").textContent=s?s.name+" · 参考 "+p.name+" 等 "+s.edges.length+" 篇论文":"";
}
$("unpin").onclick=()=>{pin();setMode("auto");};
const input=$("question");
const main=document.querySelector("main");
function feedback(message="") {
  $("feedback").textContent=message;
  $("feedback").hidden=!message;
}
function resize() {
  input.style.height="auto";
  input.rows=chatId || main.classList.contains("chat") ? 1 : 3;
  input.style.height=Math.min(input.scrollHeight,180)+"px";
  $("send").disabled=!busy && !input.value.trim();
}
function closeSidebar() {
  document.body.classList.remove("open");
  $("shade").hidden=true;
}
$("toggle").onclick=()=>{
  if (innerWidth>770) document.body.classList.toggle("collapsed");
  else { document.body.classList.remove("collapsed");document.body.classList.add("open");$("shade").hidden=false; }
};
$("shade").onclick=closeSidebar;
function setMode(value) {
  if(research && !research.caseId && value!=="auto" && research.route!==value)pin();
  mode=value;
  $("mode").querySelector("span").textContent=modes[mode];
  $("choices").hidden=true;
  $("mode").setAttribute("aria-expanded","false");
  for(const child of $("choices").children) child.classList.toggle("selected",child.dataset.id===value);
}
for (const [id,name] of Object.entries(modes)) {
  const item=button(name,null,()=>setMode(id));
  item.dataset.id=id;
  $("choices").append(item);
}
setMode("auto");
$("mode").onclick=()=>{
  $("choices").hidden=!$("choices").hidden;
  $("mode").setAttribute("aria-expanded",String(!$("choices").hidden));
};
document.addEventListener("click",e=>{if (!$("picker").contains(e.target)) setMode(mode);});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeSidebar();setMode(mode);}});
function attach(file) {
  attachment=file;
  $("attachment").hidden=!file;
  $("filename").textContent=file?.name || "";
  feedback();
}
$("detach").onclick=()=>attach(null);
$("upload").onclick=()=>$("file").click();
async function loadFile(file) {
  if (!file || busy) return;
  if (file.size>5242880 || !/\.(csv|jsonl?|txt)$/i.test(file.name))
    return feedback("支持 CSV、JSON、JSONL、TXT 文件，单个文件最大 5 MB。");
  try {
    const raw=new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer());
    if (!raw.trim()) return feedback("文件为空，请重新选择。");
    attach({name:file.name,raw});
    input.focus();
  } catch { feedback("无法读取文件，请使用 UTF-8 编码。"); }
}
$("file").onchange=e=>{loadFile(e.target.files[0]);e.target.value="";};
$("compose").ondragover=e=>{e.preventDefault();$("compose").classList.add("drag");};
$("compose").ondragleave=()=>$("compose").classList.remove("drag");
$("compose").ondrop=e=>{e.preventDefault();$("compose").classList.remove("drag");loadFile(e.dataTransfer.files[0]);};

function setChat(visible) {
  main.classList.toggle("chat",visible);
  $("welcome").hidden=$("suggestions").hidden=visible;
  $("conversation").hidden=!visible;
  input.placeholder=visible?"继续追问，或上传新的数据…":"描述你的任务、现有数据和预期目标…";
  resize();
}
function reset() {
  if (busy) return;
  pin();
  scope=null;$("stepScope")?.remove();
  closeSidebar();chatId=null;input.value="";$("crumb").textContent="新对话";
  $("conversation").replaceChildren();attach(null);setMode("auto");setChat(false);
  renderHistory();input.focus();
}
$("new").onclick=reset;
function scrollDown(){ $("scroll").scrollTop=$("scroll").scrollHeight; }
function renderHistory(){
  $("history").replaceChildren();
  if(!library.chats.length) $("history").append(element("div","empty","暂无对话"));
  for(const chat of library.chats){
    const link=button(chat.title,"chat",()=>openChat(chat),chat.id===chatId?"active":"");
    link.title=chat.title;link.disabled=busy;$("history").append(link);
  }
  $("count").textContent=library.datasets.length || "";
}
async function refresh(){
  const response=await fetch("/api/library");
  if(!response.ok) throw new Error("无法读取会话记录");
  library=await response.json();renderHistory();
}
function displayProfile(p) {
  const details=element("details");
  details.append(element("summary","",p.rows+" 条记录 · "+p.fields.length+" 个字段 · "+p.duplicates+" 条重复"));
  const tile=element("div","profile");
  tile.append(element("div","","字段："+p.fields.map(f=>f.name+(f.missing?"（缺失 "+f.missing+"）":"")).join("、")));
  if(p.targets.length) tile.append(element("div","","候选标签："+p.targets.join("、")));
  if(p.signals.length) tile.append(element("div","","评分线索："+p.signals.join("、")));
  tile.append(element("div","","首条样本："+JSON.stringify(p.sample[0]).slice(0,420)));
  details.append(tile);return details;
}
function message(question,filename) {
  const user=element("div","user",question);
  if(filename) user.append(element("small","",filename));
  const agent=element("section","agent"),head=element("div","agent-head");
  head.append(element("span","brandmark","M"),element("span","","Pi Agent"));
  const text=element("div","markdown","正在读取问题…");
  agent.append(head,text);
  $("conversation").append(user,agent);
  return {agent,head,text,user};
}
const modelName=id=>id==="deepseek-flash"?"DeepSeek Flash":id==="deepseek-v4-pro"?"DeepSeek V4 Pro":id||"Qwen2.5-VL-3B-Instruct";
function routeInfo(view,data){
  view.head.append(element("span","route",data.model?.startsWith("deepseek-")?modelName(data.model):modes[data.route]));
  if(!data.model?.startsWith("deepseek-"))view.agent.insertBefore(element("div","reason",data.reason),view.text);
  if(data.profile) view.agent.insertBefore(displayProfile(data.profile),view.text);
  view.text.textContent="正在回复…";
}
DOMPurify.addHook("afterSanitizeAttributes",node=>{
  if(node.nodeName!=="A")return;
  const href=node.getAttribute("href")||"";
  const localCase=/^\/(?:cases\?id=|evidence\?case=)[a-z]+(?:&row=\d+)?$/.test(href)||/^\/evidence\?ref=E\d+$/.test(href);
  const datasetURL=studies&&Object.values(studies.sources).some(s=>s.url===href);
  if(!/^https:\/\/openalex\.org\/W\d+$/.test(href)&&!localCase&&!datasetURL&&!/^(?:https:\/\/arxiv\.org\/abs\/\d{4}\.\d{5}v\d+|\/research\?(?:scene=[a-z]+&)?ref=E\d{2})$/.test(href)){
    node.removeAttribute("href");return;
  }
  node.setAttribute("target","_blank");node.setAttribute("rel","noopener noreferrer");
});
function markdown(el,text) {
  el.innerHTML=DOMPurify.sanitize(marked.parse(text),{ALLOWED_TAGS:["a","p","h1","h2","h3","h4","strong","em","li","ul","ol","pre","code","br","hr","blockquote","table","thead","tbody","tr","td","th"],ALLOWED_ATTR:["href"]});
}
function sourceLink(p){
  if(/^E\d{2}$/.test(p.id))return "/evidence?ref="+p.id;
  if(/^W\d+$/.test(p.id))return "https://openalex.org/"+p.id;
  return "";
}
function sourceItem(p){
  const box=element("div","sourceItem");
  const a=element("a","",(p.citation?"〔"+p.citation+"〕 ":"")+p.title);
  a.href=sourceLink(p);a.target="_blank";a.rel="noopener noreferrer";box.append(a);
  box.append(element("small","",[p.year,p.id.startsWith("E")?"站内摘要 · "+p.id:"OpenAlex · 摘要",p.note].filter(Boolean).join(" · ")));
  if(/^https:\/\/doi\.org\/10\./.test(p.doi||"")){
    const doi=element("a","doi","DOI 原文 ↗");doi.href=p.doi;doi.target="_blank";doi.rel="noopener noreferrer";box.append(doi);
  }
  return box;
}
function progress(view,steps,working,done=false){
  if(!view.log){
    view.log=element("details","toolTrace");
    view.agent.insertBefore(view.log,view.text);
  }
  const log=view.log;
  const open=log.open;
  log.hidden=!steps.length&&!working;
  log.replaceChildren();
  const papers=new Map();
  const info=element("div","traceRows");
  for(const s of steps){
    const row=element("div","traceStep");
    row.append(element("strong","",s.label),element("span","",s.summary));
    if(s.query)row.append(element("small","","检索词　"+s.query));
    if(s.stats)row.append(element("small","",s.stats.rank_by.join(" → ")+" · 每天前 "+s.stats.k+" 条 · 候选 "+s.stats.candidates+" · 正例 "+s.stats.positives));
    for(const p of s.papers||[]){
      if(!sourceLink(p))continue;
      papers.set(p.id,p);
      if(!done||!p.citation)row.append(sourceItem(p));
    }
    info.append(row);
  }
  const summary=element("summary","",working?working+"…":"工具记录 · "+steps.length+" 步"+(papers.size?" · 检索到 "+papers.size+" 篇文献":""));
  log.append(summary,info);
  log.open=done?false:open||!!working;
  if(!done)return;
  const sources=[...papers.values()].filter(p=>p.citation).sort((a,b)=>a.citation-b.citation);
  if(sources.length){
    const cited=element("section","citations");
    cited.append(element("strong","","本轮引用 · 摘要依据"),...sources.map(sourceItem));
    view.agent.append(cited);
  }
  const drafts=steps.flatMap(step=>step.drafts||[]);
  if(drafts.length){
    const group=element("section","draftList");
    group.append(element("strong","","实验草稿 · 确认保存后才会进入看板"));
    for(const d of drafts){
      const b=element("button","draftItem");
      b.append(element("span","",d.route),element("b","",d.title),element("span","","编辑 ↗"));
      b.onclick=()=>{
        const origin=view.agent.querySelector(".decision .goMap")||view.text.querySelector('a[href^="/cases?id="],a[href^="/evidence?case="]');
        const sourcesText=sources.map(p=>p.title+" "+new URL(sourceLink(p),location.origin).href).join("\n");
        const description=d.description+(sourcesText?"\n\n本轮调研来源\n"+sourcesText.slice(0,2400):"")+(origin?"\n"+origin.href:"");
        sessionStorage.setItem("pi-task",JSON.stringify({title:d.title,description,route:d.route}));
        location.href="/tasks?draft=1";
      };
      group.append(b);
    }
    view.agent.append(group);
  }
}
function proposal(view,data,g){
  const older=[...$("conversation").querySelectorAll(".decision")].filter(el=>el.dataset.solution===g.id);
  const link=element("a","goMap","查看证据链 →");
  link.href="/evidence?solution="+g.id;
  for(const a of view.text.querySelectorAll("a[href]")){
    const id=a.getAttribute("href").match(/(?:ref=|openalex\.org\/)([EW]\d+)$/)?.[1];
    if(id&&allSteps(g).some(s=>s.refs.includes(id))){
      a.href=link.href+"&ref="+id;a.removeAttribute("target");a.title="查看本步证据与原文";
    }
  }
  const box=element("section","decision"),summary=element("div");
  box.dataset.solution=g.id;
  const changed=allSteps(g).filter(s=>g.changed?.includes(s.key));
  const followup=older.length&&changed.length;
  if(followup){
    summary.append(element("strong","","已更新方案 · "+changed.map(s=>s.name).join("、")));
    link.href+="&step="+changed[0].key;
  }else summary.append(element("strong","","本期方案 · "+routeLabel(g)),element("div","",g.reason));
  for(const el of older)el.closest(".agent").querySelector(".consent")?.remove();
  box.append(summary,link);view.agent.insertBefore(box,view.text);
  const ask=element("section","consent"),actions=element("div");
  const submit=element("button","accept","核对并提交任务"),change=element("button","","调整方案");
  submit.type=change.type="button";
  submit.onclick=()=>preview(g);
  change.onclick=()=>{input.focus();input.placeholder="告诉我想调整的步骤、约束或评测目标";};
  const again=link.cloneNode(true);again.textContent="查看证据链 →";
  actions.append(submit,change,again);
  ask.append(element("strong","","要按这套方法提交实验任务吗？"),element("small","","确认保存后才会写入共享看板，不会自动启动训练。"),actions);
  view.agent.insertBefore(ask,view.text.nextSibling);
  view.agent.openProposal=submit.onclick;
}
function finish(view,data) {
  markdown(view.text,data.answer);
  if(data.trace?.length)progress(view,data.trace,null,true);
  const g=data.trace?.find(s=>s.graph)?.graph;
  if(g)proposal(view,data,g);
  if(data.truncated) view.agent.append(element("p","reason","已达到本次输出上限，可继续追问。"));
  const tools=element("div","tools");
  const copy=button("复制","copy",async()=>{
    try { await navigator.clipboard.writeText(data.answer);copy.lastChild.textContent="已复制"; }
    catch { feedback("复制失败，请选中回答后复制。"); }
  });
  const download=button("导出方案","download",()=>{
    const a=element("a");
    const content=("# "+data.question+"\n\n"+data.answer).replaceAll("](/evidence?","]("+location.origin+"/evidence?").replaceAll("](/cases?","]("+location.origin+"/cases?").replaceAll("](/research?","]("+location.origin+"/research?");
    a.href=URL.createObjectURL(new Blob([content],{type:"text/markdown;charset=utf-8"}));
    a.download="Miao‘s Platform-"+(modes[data.route]||data.route)+".md";a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  });
  const task=button("建实验任务","plus",()=>{
    const origin=data.answer.match(/\/cases\?id=([a-z]+)(?:&row=(\d+))?/);
    const studyId=origin?.[1];
    const study=studies?.cases.find(t=>t.id===studyId);
    const topic=study?.title||data.question?.split("\n")[0]||data.answer.match(/^## (.+)/m)?.[1]||"验证新方案";
    const variant=data.answer.split("## 针对本次输入的设计变体")[1]?.split("## ")[0];
    const description=data.model?.startsWith("deepseek-")?
      "请核对后保存，移除不宜共享的内容。\n"+data.answer.slice(0,3400)+(data.answer.length>3400?"\n（仅摘录前 3400 字，完整方案见对话）":""):variant?"请核对后保存，移除不宜共享的内容。\n"+variant.split("\n").slice(1).join("\n").slice(0,1400):"请填写可共享的实验动作与验收标准。";
    const draft={title:topic.slice(0,100),description,route:modes[data.route]||"其他"};
    if(study){
      const src=studies.sources[study.source];
      draft.scene=src.name;
      draft.description=[src.dataset+" · "+study.metric+" "+study.flagged+"/"+study.n,study.finding,study.idea,description,study.control,study.reject,location.origin+origin[0]].join("\n");
    }
    sessionStorage.setItem("pi-task",JSON.stringify(draft));
    location.href="/tasks?draft=1";
  });
  tools.append(copy,download);
  if(!g&&!data.trace?.some(s=>s.drafts?.length))tools.append(task);
  tools.append(element("span","",modelName(data.model)));
  view.agent.append(tools);
}
async function openChat(chat){
  if(busy) return;
  closeSidebar();
  try{
    const response=await fetch("/api/chat?id="+encodeURIComponent(chat.id));
    if(!response.ok) throw new Error();
    const turns=await response.json();
    if (busy) return;
    reset();chatId=chat.id;$("crumb").textContent=chat.title;setChat(true);
    for(const turn of turns){
      const view=message(turn.question,turn.filename);
      const dataset=library.datasets.find(d=>d.id===turn.dataset);
      routeInfo(view,{...turn,profile:dataset?.profile});finish(view,turn);
    }
    attach(library.datasets.find(d=>d.id===turns.at(-1)?.dataset) || null);
    if(turns.length&&!turns.at(-1).model?.startsWith("deepseek-"))feedback("旧对话不会发给 DeepSeek。请在新问题里补充必要背景。");
    const link=turns[0]?.answer.match(/\/(?:cases\?id=|evidence\?case=)([a-z]+)(?:&row=(\d+))?/);
    const sid=link?.[1];
    const c=studies?.cases.find(t=>t.id===sid);if(c)useCase(c,false,Number(link?.[2]));
    renderHistory();scrollDown();
  }catch{feedback("打开对话失败，请刷新重试。");}
}
function showDialog(title) {
  closeSidebar();
  $("dialog").querySelector("h2").textContent=title;
  $("content").replaceChildren();$("dialog").showModal();return $("content");
}
$("close").onclick=()=>$("dialog").close();
$("skills").onclick=()=>{
  const content=showDialog("技能库");
  for(const s of library.skills){
    const group=element("details");
    group.append(element("summary","",skillNames[s.name] || s.name),element("div","profile",s.description+" "+s.instructions));
    content.append(group);
  }
};
$("datasets").onclick=()=>{
  const content=showDialog("数据集");
  content.append(element("p","","提交成功后，数据保存在阿里云 ECS。选择数据集可在当前对话中复用。"));
  for(const d of library.datasets){
    const row=button(d.name,"file",()=>{attach(d);$("dialog").close();input.focus();});
    row.disabled=busy;row.append(element("span","",d.profile.rows+" 条"));content.append(row,displayProfile(d.profile));
  }
  const add=button("上传新数据","plus",()=>{$("dialog").close();$("file").click();});
  add.disabled=busy;content.append(add,element("p","","支持 UTF-8 编码的 CSV、JSON、JSONL 和 TXT，单个文件最多 5 MB、5 万条记录。"));
};
async function health(){
  try { lastStatus=await (await fetch("/api/health",{signal:AbortSignal.timeout(6500)})).json(); }
  catch { lastStatus={online:false,storage:false}; }
  if(lastStatus.model){
    $("modelName").textContent=modelName(lastStatus.model);
    $("providerNote").textContent=modelName(lastStatus.model)+" · 按量计费 · 附件仅发送字段名和汇总统计";
  }
  const ready=lastStatus.online && lastStatus.storage;
  $("light").classList.toggle("ok",ready);$("light").textContent=ready?"已连接":"连接异常";
  $("model").querySelector(".dot").classList.toggle("ok",ready);
}
$("model").onclick=$("status").onclick=async()=>{
  const content=showDialog("运行环境");
  content.append(element("p","","正在检查连接…"));await health();
  if($("dialog").querySelector("h2").textContent!=="运行环境") return;
  content.replaceChildren();
  content.append(element("h3","","阿里云 ECS · "+(lastStatus.storage?"已连接":"不可用")),element("p","","Pi Agent Core 运行在 ECS，SQLite 保存数据集和对话。"));
  content.append(element("h3","",(lastStatus.model||"DeepSeek")+" · "+(lastStatus.online?"已连接":"不可用")),element("p","","ECS 直接调用 DeepSeek 官方 API，按用量计费。发送当前问题、近期同模型对话、相关公开资料和附件统计，不转发附件原文。请先移除敏感信息。"));
  content.append(element("p","","开启「查论文」时，Pi 可用预设的公开英文方法词检索 OpenAlex，不会把业务问题或表格发给检索服务。关闭后仍可检索站内论文。摘要不等于全文，方法需要本项目数据验证。"));
  content.append(element("p","","实验草稿需要确认后保存。训练与模型发布需单独执行。"));
};
const researchMode=$("researchMode");
researchMode.onclick=()=>researchMode.setAttribute("aria-pressed",researchMode.getAttribute("aria-pressed")!=="true");
function lock(value){
  researchMode.disabled=value;
  busy=value;
  for(const key of ["new","upload","mode","detach","datasets","unpin"]) $(key).disabled=value;
  input.readOnly=value;
  $("send").replaceChildren(icon(value?"close":"up"));
  $("send").title=value?"停止生成":"发送 · Enter";
  $("send").setAttribute("aria-label",value?"停止生成":"发送");
  renderHistory();resize();
}
input.oninput=resize;
input.onkeydown=e=>{
  if(e.key==="Enter" && !e.shiftKey && !e.isComposing && !busy){e.preventDefault();$("compose").requestSubmit();}
};
$("compose").onsubmit=async event=>{
  event.preventDefault();
  if(busy){activeRequest?.abort();return;}
  const question=input.value.trim();
  if(!question) return;
  const pending=$("conversation").querySelector(".agent:last-child")?.openProposal;
  if(pending&&!attachment?.raw&&/^(?:好[的啊]?|是的?|可以|同意|确认|提交|确认提交|按(?:这个|这套|该)?(?:方法|方案)提交)(?:任务|实验任务)?[。!！ ]*$/.test(question)){pending();return;}
  const payload={question,mode,solutionId:scope?.id,stepKey:scope?.key,onlineResearch:researchMode.getAttribute("aria-pressed")==="true",chatId,datasetId:attachment?.id || null,sceneId:research?.sceneId,ref:research?.ref,caseId:research?.caseId,caseRow:research?.caseRow};
  if(attachment?.raw) payload.file=attachment;
  activeRequest=new AbortController();
  lock(true);feedback();input.value="";setChat(true);
  const view=message(question,attachment?.name);
  let answer="", start, done;
  const steps=[];
  scrollDown();
  try{
    const response=await fetch("/api/plan",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal:activeRequest.signal});
    if(!response.ok) throw new Error((await response.json()).error);
    const reader=response.body.pipeThrough(new TextDecoderStream()).getReader();
    let pending="";
    while(true){
      const part=await reader.read();
      if(part.done) break;
      const lines=(pending+part.value).split("\n");pending=lines.pop();
      const initial=!answer;
      const follow=$("scroll").scrollHeight-$("scroll").scrollTop-$("scroll").clientHeight<130;
      for(const line of lines){
        if(!line)continue;
        const data=JSON.parse(line);
        if(data.type==="start"){start=data;routeInfo(view,data);}
        if(data.type==="working")progress(view,steps,data.label);
        if(data.type==="tool"){steps.push(data.step);progress(view,steps,null);}
        if(data.type==="delta") answer+=data.text;
        if(data.type==="error") throw new Error(data.error);
        if(data.type==="done") done=data;
      }
      if(answer) markdown(view.text,answer);
      if(initial && answer.startsWith("## ")) view.user.scrollIntoView({block:"start"});
      else if(follow)scrollDown();
    }
    if(!done)throw new Error("连接中断，请重新发送。");
    const nearBottom=$("scroll").scrollHeight-$("scroll").scrollTop-$("scroll").clientHeight<130;
    finish(view,{...start,...done,question,answer:done.answer||answer});
    if(!chatId)$("crumb").textContent=question.slice(0,52);
    chatId=done.id;
    const savedGraph=done.trace?.find(s=>s.graph)?.graph;
    if(savedGraph&&scope?.id!==savedGraph.id){scope={id:savedGraph.id};$("stepScope")?.remove();}
    if(done.dataset) attach({id:done.dataset,name:start.filename});
    if(done.trace?.some(s=>s.graph))view.agent.querySelector(".decision").scrollIntoView({block:"start"});
    else if(nearBottom)scrollDown();
    try{await refresh();}catch{feedback("方案已保存，刷新页面可查看历史。");}
  }catch(error){
    view.agent.remove();view.user.remove();input.value=question;
    if(!chatId)setChat(false);
    feedback(error.name==="AbortError"?"生成已停止。":error.message || "请求失败，请稍后重试。");
  }finally{lock(false);activeRequest=null;input.focus({preventScroll:true});}
};
refresh().then(()=>{
  if(params.has("chat")){
    const chat=library.chats.find(c=>c.id===params.get("chat"));
    if(chat)return openChat(chat).then(()=>{
      if(chatId!==chat.id||!params.has("solution"))return;
      if(params.has("expand")){
        input.value="请细化整张方法图，保留已有模块，按实际依赖拆分业务动作，写清分支、并行和有限重试的退出条件。结合现有数据判断 Agent 与 SFT、RL 是否能组合，标出并行工作、依赖和候选路线，给每个子步骤解释前提与取舍，有适用文献时再附上。";resize();input.focus();
      }
      const id=params.get("solution"),key=params.get("step");
      scope={id,key};
      if(note?.solution===id&&note.prompt){input.value=note.prompt;resize();input.focus();}
      if(!key)return;
      const badge=element("button","stepScope","正在完善 "+key+" · "+(params.get("name")||"所选步骤")+"　×");
      badge.id="stepScope";badge.type="button";badge.title="退出当前步骤，继续讨论整体方案";
      badge.onclick=()=>{scope={id};badge.remove();input.placeholder="继续追问，或上传新的数据…";};
      $("compose").prepend(badge);input.placeholder="这一步需要修改或补充什么？";input.focus();
    });
    feedback("当前浏览器无法访问这段对话。");
  }
}).catch(()=>feedback("无法加载数据，请检查连接。"));
health();setInterval(health,30000);resize();
const params=new URLSearchParams(location.search);
let note;
if(params.has("draftNode")){
 const token="pi-note-"+params.get("draftNode");
 try{note=JSON.parse(sessionStorage.getItem(token));sessionStorage.removeItem(token);}catch{}
 if(note&&!note.solution&&!params.has("chat")){
   input.value=(note.goal+"\n"+note.prompt).slice(0,2000);resize();input.focus();
 }
}
loadStudies().catch(()=>feedback("无法加载公开案例，仍可输入自己的场景。"));
if(params.get("demo")==="hybrid")fetch("/api/hybrid").then(r=>r.json()).then(d=>{
  if(!input.value&&!busy&&!chatId){input.value=d.question+" 请按模块细化 Agent 和 SFT 的分工、依据与验收步骤。";resize();input.focus();}
}).catch(()=>feedback("无法载入混合方案示例。"));
if(params.has("scene")){
  try{
    const c=await (await fetch("/api/research")).json();
    const s=c.scenes.find(s=>s.id===params.get("scene"));
    const e=s?.edges.find(e=>e.ref===params.get("ref"))||s?.edges[0];
    if(s && !input.value && !busy && !chatId){
      const p=c.papers.find(p=>p.id===e.ref);
      setMode("auto");pin(s,p);
      input.value=s.topic+"。"+s.question+" 请结合数据设计新的干预和消融实验，说明何时应放弃。";
      resize();input.focus();history.replaceState(null,"","/");
    }
  }catch{feedback("关联调研文献失败，请刷新重试。");}
}
