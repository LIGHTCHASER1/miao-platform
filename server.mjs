import {discussionContext,discuss,threads} from "./discussion.mjs";
import {model} from "./planner.mjs";
import {solutionStore,surfaceJSON} from "./solutions.mjs";
import { createServer } from "node:http";
import { lab,example,evidenceFor } from "./cases.mjs";
import { taskStore } from "./tasks.mjs";
import { designs,pilot,pilotNote } from "./synthesis.mjs";
import { catalog, searchPapers, retrieve } from "./research.mjs";
import { randomUUID, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { skills, plan, chooseRoute, profileFile, parseRows, modelId, endpoint, planError } from "./planner.mjs";

if (!process.env.DEEPSEEK_API_KEY) throw new Error("Model credentials missing");
const db = new DatabaseSync("data/studio.sqlite");
db.exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;");
db.exec("CREATE TABLE IF NOT EXISTS datasets(id TEXT PRIMARY KEY, owner TEXT, name TEXT, raw TEXT, profile TEXT, created INTEGER)");
db.exec("CREATE TABLE IF NOT EXISTS chats(id TEXT PRIMARY KEY, owner TEXT, title TEXT, updated INTEGER)");
db.exec("CREATE TABLE IF NOT EXISTS turns(id INTEGER PRIMARY KEY, chat TEXT REFERENCES chats(id), question TEXT, answer TEXT, dataset TEXT REFERENCES datasets(id), route TEXT, reason TEXT, tokens INTEGER, truncated INTEGER)");
if(!db.prepare("PRAGMA table_info(turns)").all().some(c=>c.name==="model"))
  db.exec("ALTER TABLE turns ADD COLUMN model TEXT NOT NULL DEFAULT 'Qwen2.5-VL-3B-Instruct'");
if(!db.prepare("PRAGMA table_info(turns)").all().some(c=>c.name==="trace"))
  db.exec("ALTER TABLE turns ADD COLUMN trace TEXT NOT NULL DEFAULT '[]'");
const assets = new Map([
  ["/delivery.js",["web/delivery.js","text/javascript"]],["/delivery-view.js",["web/delivery-view.js","text/javascript"]],["/delivery.css",["web/delivery.css","text/css"]],
  ["/harness.js",["web/harness.js","text/javascript"]],["/discussion.js",["web/discussion.js","text/javascript"]],
  ["/evidence",["web/evidence.html","text/html"]],["/evidence.js",["web/evidence.js","text/javascript"]],["/evidence.css",["web/evidence.css","text/css"]],
  ["/case-layout.css",["web/case-layout.css","text/css"]],
  ["/protocol/fetch_public.py",["experiments/fetch_public.py","text/plain"]],
  ["/protocol/open_cases.py",["experiments/open_cases.py","text/plain"]],["/protocol/gsm_probe.py",["experiments/gsm_probe.py","text/plain"]],
  ["/tasks",["web/tasks.html","text/html"]], ["/tasks.js",["web/tasks.js","text/javascript"]], ["/tasks.css",["web/tasks.css","text/css"]],
  ["/math-pilot.json",["research/math-pilot.json","application/json"]], ["/math-formula.json",["research/math-formula.json","application/json"]],

  ["/flow.js",["web/flow.js","text/javascript"]],["/flow.css",["web/flow.css","text/css"]],["/dagre.js",["web/vendor/dagre.min.js","text/javascript"]],
  ["/proposal.js",["web/proposal.js","text/javascript"]],
  ["/research.css",["web/research.css","text/css"]],
  ["/", ["web/index.html","text/html"]], ["/app.js",["web/app.js","text/javascript"]],
  ["/style.css",["web/style.css","text/css"]], ["/marked.js",["node_modules/marked/lib/marked.esm.js","text/javascript"]],
  ["/purify.js",["node_modules/dompurify/dist/purify.es.mjs","text/javascript"]]
]);
const active = new Set();
const board=taskStore(db);
const solutions=solutionStore(db);
const one = (sql,...args) => db.prepare(sql).get(...args);
const all = (sql,...args) => db.prepare(sql).all(...args);
const run = (sql,...args) => db.prepare(sql).run(...args);
const getChat = (owner,id) => one("SELECT * FROM chats WHERE owner=? AND id=?",owner,id);
function turns(id) {
  return all("SELECT t.*, d.name AS filename FROM turns t LEFT JOIN datasets d ON d.id=t.dataset WHERE chat=? ORDER BY t.id",id).map(t=>({...t,trace:JSON.parse(t.trace)}));
}
function sendJson(res, status, value) {
  res.writeHead(status, {"Content-Type":"application/json; charset=utf-8"});
  res.end(surfaceJSON(value));
}
function error(res,status,message) { sendJson(res,status,{error:message}); }

async function readBody(req) {
  let size = 0;
  const buffers = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 12 * 1024 * 1024) throw new Error("too large");
    buffers.push(chunk);
  }
  return JSON.parse(Buffer.concat(buffers).toString("utf8"));
}
async function ask(req,res,owner) {
  let body;
  try { body = await readBody(req); }
  catch { return error(res,400,"请求过大或格式有误，请缩小文件再试。"); }
  const {mode="auto",file,chatId,datasetId} = body || {};
  const question = typeof body?.question === "string" ? body.question.trim() : "";
  if (!question || question.length>2000 || !["auto","harness","sft","rl"].includes(mode))
    return error(res,400,"请填写 1 至 2000 字的场景和有效路线。");
  if (chatId && (typeof chatId !== "string" || !getChat(owner,chatId)))
    return error(res,404,"找不到这段对话。");
  const id = chatId || randomUUID();
  if (active.has(id) || active.size >= 4) return error(res,409,"正在处理其他请求，请稍后再试。");
  const history = chatId ? turns(id).filter(t=>t.model===modelId) : [];
  const fresh=/^(?:另一个(?:任务|场景|问题)|新(?:任务|场景|方案)[，：: ]|另起(?:一个)?方案|换个场景)/.test(question);
  const solution=chatId&&!fresh?solutions.get(owner,{chat:id,id:typeof body.solutionId==="string"?body.solutionId:null}):null;
  if(!fresh&&body.solutionId&&!solution)return error(res,404,"当前对话找不到这份方案。");
  const focus=fresh?null:body.stepKey;
  if(focus&&!solution?.graph.steps.some(s=>s.key===focus||s.parts?.some(p=>p.key===focus)))return error(res,400,"请重新选择方案步骤。");
  let dataset = null;
  let profile = null, rows;
  const previous = datasetId === undefined ? history.at(-1)?.dataset : datasetId;
  if (file) {
    if (typeof file.raw !== "string" || typeof file.name !== "string" || file.name.length>180 ||
        Buffer.byteLength(file.raw)>5*1024*1024) return error(res,400,"每次可上传一个 5 MB 以内的文件。");
    try { rows=parseRows(file.name,file.raw);profile=profileFile(file.name,file.raw,rows); }
    catch (e) {
      const reason = /^[\u4e00-\u9fff]|^CSV 表头/.test(e.message) ? e.message : "请检查 UTF-8 编码、列数和 JSON 结构";
      return error(res,400,"解析失败，"+reason+"。");
    }
    dataset = {id:randomUUID(), name:file.name};
  } else if (previous) {
    if (typeof previous !== "string") return error(res,400,"数据集无效。");
    dataset = one("SELECT id,name,profile FROM datasets WHERE id=? AND owner=?",previous,owner);
    if (!dataset) return error(res,404,"找不到这个数据集。");
    profile = JSON.parse(dataset.profile);
  }
  const getRows=dataset?()=>rows??=parseRows(dataset.name,one("SELECT raw FROM datasets WHERE id=? AND owner=?",dataset.id,owner).raw):undefined;
  const study=example(body.caseId,body.caseRow);
  if(body.caseRow!=null && !study?.selected)return error(res,400,"未找到这条公开样本。");
  if(body.caseId && !study)return error(res,400,"未找到公开案例。");
  const match=body.sceneId && catalog.scenes.find(s=>s.id===body.sceneId);
  if((body.sceneId && !match) || (body.ref && !match?.edges?.some(e=>e.ref===body.ref)))
    return error(res,400,"找不到对应的场景或证据。");
  const {route,reason} = study && mode==="auto"?{route:study.route,reason:"根据公开样本和实测基线提出实验，结果仍需独立验证"}:chooseRoute(mode==="auto" && match?match.route:mode,question + "\n" + (history[0]?.question || ""),profile);
  const evidence=study?evidenceFor(study):match?retrieve({question,history,profile,route,sceneId:match.id,ref:body.ref}):{items:[]};
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),210000);
  active.add(id);
  res.on("close",()=>{ if (!res.writableEnded) controller.abort(); });
  res.writeHead(200,{"Content-Type":"application/x-ndjson; charset=utf-8","X-Accel-Buffering":"no"});
  const send = obj => { if (!res.destroyed) res.write(surfaceJSON(obj)+"\n"); };
  try {
    send({type:"start",id,model:modelId,route,reason,filename:dataset?.name,profile,evidence:evidence.items.map(i=>i.p.id),scene:evidence.scene?.id});
    const result = await plan({question,profile,history:fresh?[]:history,solution,focus,route,mode,evidence,study,getRows,onlineResearch:body.onlineResearch===true,signal:controller.signal,send});
    if (controller.signal.aborted) return;
    let turnId;
    db.exec("BEGIN IMMEDIATE");
    try {
      if (file) run("INSERT INTO datasets VALUES(?,?,?,?,?,?)",dataset.id,owner,file.name,file.raw,JSON.stringify(profile),Date.now());
      if (!chatId) run("INSERT INTO chats VALUES(?,?,?,?)",id,owner,question.slice(0,52),Date.now());
      const graph=result.trace.find(s=>s.graph)?.graph;
      const saved=result.trace.map(s=>s.graph?{label:s.label,summary:s.summary,solutionId:s.graph.id}:s);
      turnId=run("INSERT INTO turns(chat,question,answer,dataset,route,reason,tokens,truncated,model,trace) VALUES(?,?,?,?,?,?,?,?,?,?)",
          id,question,result.answer,dataset?.id || null,result.route,result.reason||reason,result.tokens ?? null,Number(result.truncated),modelId,JSON.stringify(saved)).lastInsertRowid;
      if(graph)solutions.save(id,question,graph,turnId);
      run("UPDATE chats SET updated=? WHERE id=?",Date.now(),id);
      db.exec("COMMIT");
    } catch(e) { db.exec("ROLLBACK"); throw e; }
    send({type:"done",id,turnId,route:result.route,reason:result.reason||reason,model:modelId,dataset:dataset?.id || null,tokens:result.tokens,truncated:result.truncated,trace:result.trace,answer:result.answer});
  } catch(e) {
    const message=planError(String(e.message));
    console.error("Plan failed",message);
    send({type:"error",error:message+" 输入已保留。"});
  } finally { clearTimeout(timer); active.delete(id); res.end(); }
}

const conversations=threads(db);
async function discussNode(req,res,owner){
 let b;
 try{b=await readBody(req);}catch{return error(res,400,"讨论内容无法读取。");}
 const {solution,key,sample,question,revision}=b||{};
 if(typeof key!=="string"||key.length>64||typeof solution!=="string"||solution.length>100||
    question!==undefined&&(typeof question!=="string"||!question.trim()||question.length>1500))return error(res,400,"请选择节点，提问请控制在 1500 字内。");
 let context;
 if(solution==="demo:hybrid"){
   const demo=JSON.parse(readFileSync("web/hybrid.json","utf8"));
   context=discussionContext(demo,key,demo.papers);
 }else if(solution.startsWith("case:")||solution.startsWith("scene:")){
   const [kind,id]=solution.split(":");
   const item=(kind==="case"?lab.cases:catalog.scenes).find(c=>c.id===id);
   if(item&&sample?.target&&JSON.stringify(sample).length<12000)
     context={...sample,goal:item.question,sources:catalog.papers.filter(p=>sample.target.refs?.includes?.(p.id))};
 }else{
   const found=solutions.get(owner,{id:solution});
   if(!found)return error(res,404,"无法访问该方案。");
   if(found.graph.revision!==revision)return error(res,409,"方案已更新，刷新后请重新选择节点。");
   context=discussionContext(found,key,[...catalog.papers,...found.trace.flatMap(t=>t.papers||[])]);
 }
 if(!context)return error(res,404,"未找到该节点。");
 const topic=JSON.stringify([solution,context.target.name,key]);
 const history=conversations.read(owner,topic);
 if(question===undefined)return sendJson(res,200,{history});
 const task=owner+topic;
 if(active.has(task)||active.size>=4)return error(res,409,"仍有请求在处理，请稍后再试。");
 const controller=new AbortController();
 res.on("close",()=>{if(!res.writableEnded)controller.abort();});
 const timer=setTimeout(()=>controller.abort(),65000);
 active.add(task);
 try{
   const answer=await discuss({model,context,history,question:question.trim(),signal:controller.signal});
   conversations.add(owner,topic,question.trim(),answer);
   sendJson(res,200,{answer});
 }catch{error(res,503,"暂时未得到回答，问题已保留，请稍后再试。");}
 finally{active.delete(task);clearTimeout(timer);}
}
async function handle(req,res) {
  res.setHeader("Cache-Control","no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Content-Security-Policy","default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  const host = req.headers.host;
  if (!["127.0.0.1:18081","localhost:18081"].includes(host)) return error(res,403,"请通过本机隧道访问。");
  if (req.headers.origin && req.headers.origin !== "http://"+host) return error(res,403,"来源不匹配。");
  const url = new URL(req.url,"http://"+host);
  const path = url.pathname;
  if(path==="/api/tasks"){
    if(req.method==="GET")return sendJson(res,200,board.load());
    if(req.method==="POST" && req.headers["content-type"]?.startsWith("application/json")){
      try{
        const result=board.save(await readBody(req));
        return sendJson(res,result.code||200,result);
      }catch(e){return error(res,400,/^[\u4e00-\u9fff]/.test(e.message)?e.message:"任务内容无效");}
    }
    return error(res,405,"请求方法错误。");
  }
  let owner = req.headers.cookie?.match(/(?:^|; *)pi_studio=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (!owner) {
    owner = randomBytes(32).toString("hex");
    res.setHeader("Set-Cookie","pi_studio="+owner+"; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000");
  }
  if(req.method==="POST"&&path==="/api/discuss"&&req.headers["content-type"]?.startsWith("application/json"))
    return discussNode(req,res,owner);
  if (req.method === "POST" && path === "/api/plan" && req.headers["content-type"]?.startsWith("application/json"))
    return ask(req,res,owner);
  if (req.method !== "GET") return error(res,405,"请求方法错误。");
  if(path==="/cases"||path==="/research"){
    const q=url.searchParams;
    if(path==="/cases"&&q.has("id")){q.set("case",q.get("id"));q.delete("id");}
    res.writeHead(302,{Location:"/evidence"+(q.size?"?"+q:"")});return res.end();
  }
  if(path==="/api/hybrid")return sendJson(res,200,JSON.parse(readFileSync("web/hybrid.json","utf8")));
  if(path==="/api/evidence"){
    const id=url.searchParams.get("solution"),turn=url.searchParams.get("turn");
    if(!id&&!turn)return sendJson(res,200,solutions.list(owner));
    const result=solutions.get(owner,{id,turn});
    if(!result)return error(res,404,"当前浏览器无法访问这份方案。");
    return sendJson(res,200,result);
  }
  if(path==="/protocol/gsm-results.json"){
    const run=JSON.parse(readFileSync("labs/gsm_run.json","utf8"));
    return sendJson(res,200,{source:lab.sources.gsm.url,license:example("solver").extra.license,run});
  }
  if(path==="/api/cases")return sendJson(res,200,lab);
  if (path === "/api/research") return sendJson(res,200,{...catalog,designs,pilot,pilotNote});
  if (path === "/api/research/search") return sendJson(res,200,searchPapers(url.searchParams.get("q")||"").map(x=>x.id));
  if (assets.has(path)) {
    const [filename,mime] = assets.get(path);
    const data = readFileSync(filename);
    res.writeHead(200,{"Content-Type":mime+"; charset=utf-8"});
    return res.end(data);
  }
  if (path === "/api/health") {
    let online = false;
    try {
      const reply = await fetch(endpoint+"/models",{headers:{Authorization:"Bearer "+process.env.DEEPSEEK_API_KEY},signal:AbortSignal.timeout(4000)});
      online = reply.ok && (await reply.json()).data.some(m=>m.id===modelId);
    } catch {}
    return sendJson(res,200,{online,provider:"DeepSeek",model:modelId,storage:one("SELECT 1 AS ok").ok===1});
  }
  if (path === "/api/library") {
    const chats = all("SELECT id,title,updated FROM chats WHERE owner=? ORDER BY updated DESC",owner);
    const datasets = all("SELECT id,name,profile,created FROM datasets WHERE owner=? ORDER BY created DESC",owner)
      .map(d=>({...d,profile:JSON.parse(d.profile)}));
    const visibleSkills=skills.map(s=>s.name==="evidence-map"?{...s,instructions:s.instructions.replace(/## 先选底座[\s\S]*?(?=## 工作流编排)/,"").replace(/^- ground\.runtime .*$/gm,"")}:s);
    return sendJson(res,200,{chats,datasets,skills:visibleSkills});
  }
  if (path === "/api/chat") {
    const id = url.searchParams.get("id");
    if (getChat(owner,id)) return sendJson(res,200,solutions.hydrate(id,turns(id)));
  }
  return error(res,404,"未找到此资源。");
}
createServer((req,res)=>handle(req,res).catch(e=>{
  console.error("Request failed",e.name,e.code);
  if (!res.headersSent) error(res,500,"服务暂时不可用。");
  else res.end();
})).listen(18081,"127.0.0.1");
