import {randomUUID} from "node:crypto";

// Conversations provide context. A solution has its own identity and stable stage keys.
function withMethods(g){
  const used=new Set(g.steps.flatMap(s=>(s.parts||[]).filter(p=>p.phase==="now").map(p=>p.method)));
  return {...g,methods:[...new Set([g.primary,...["harness","sft","rl"].filter(m=>used.has(m))])]};
}
function identify(s,key,original){
  const old=original?.parts||[],used=new Set();
  let next=Math.max(0,...old.map(p=>Number(p.key.split(".")[1])))+1;
  const parts=(s.parts||[]).map((p,i)=>{
    const same=old.find(x=>x.name===p.name&&!used.has(x.key));
    const prior=same||(!s.parts.some(t=>t.name===old[i]?.name)&&!used.has(old[i]?.key)?old[i]:null);
    const k=prior?.key||key+"."+next++;used.add(k);
    return {...p,key:k,...(prior?.history?{history:prior.history}:{})};
  });
  return {...s,key,parts};
}
const snapshot=({history,...node})=>node;
export function initialSolution(graph,id=randomUUID()){
  return withMethods({...graph,id,revision:1,steps:graph.steps.map((s,i)=>identify(s,"S"+(i+1)))});
}
export function updateSolution(prev,patch,focus=""){
  if(!prev)return initialSolution(patch);
  const steps=prev.steps.slice(),changed=new Set();
  if(focus?.includes(".")){
    const i=steps.findIndex(s=>s.parts?.some(p=>p.key===focus));
    if(i<0||!patch.part)throw Error("未找到子步骤");
    const parts=steps[i].parts.map(p=>p.key===focus?{...patch.part,key:focus,history:[snapshot(p),...(p.history||[])].slice(0,12)}:p);
    steps[i]={...steps[i],parts};
    return withMethods({...prev,steps,changed:[focus],revision:prev.revision+1});
  }
  for(const entry of patch.steps){
    const {key,...s}=entry;
    if(focus&&key!==focus)throw Error("只能调整选定步骤");
    if(key==="new"){
      const k="S"+(steps.length+1);steps.push(identify(s,k));changed.add(k);continue;
    }
    const i=steps.findIndex(x=>x.key===key);
    if(i<0||changed.has(key))throw Error("请使用已有的大步骤编号且不要重复");
    changed.add(key);
    const old=steps[i];
    // A revision replaces the claims and sources together. Superseded claims stay inspectable.
    const previous={...snapshot(old),parts:old.parts?.map(snapshot)};
    steps[i]={...identify(s,key,old),history:[previous,...(old.history||[])].slice(0,12)};
  }
  const decision=focus?{}:{primary:patch.primary,reason:patch.reason,agent:patch.agent,sft:patch.sft,rl:patch.rl};
  return withMethods({...prev,...decision,seed:prev.seed||patch.seed,steps,changed:[...changed],revision:prev.revision+1});
}
export function contextOfSolution(graph){
  if(!graph)return "";
  const {steps,architecture,delivery,...head}=graph;
  return JSON.stringify({...head,steps:steps.map(({history,parts,...s})=>({...s,parts:parts?.map(({history,example,...p})=>p)}))});
}
export function solutionStore(db){
  db.exec(`CREATE TABLE IF NOT EXISTS solutions(
    id TEXT PRIMARY KEY,chat TEXT NOT NULL REFERENCES chats(id),goal TEXT NOT NULL,
    graph TEXT NOT NULL,updated INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS by_chat ON solutions(chat,updated);
    CREATE TABLE IF NOT EXISTS solution_sources(
      turn INTEGER PRIMARY KEY REFERENCES turns(id), solution TEXT NOT NULL REFERENCES solutions(id));
    CREATE INDEX IF NOT EXISTS by_solution ON solution_sources(solution,turn);`);
  const save=(chat,goal,graph,turn)=>{
    db.prepare("INSERT INTO solutions VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET graph=excluded.graph,updated=excluded.updated WHERE solutions.chat=excluded.chat")
      .run(graph.id,chat,goal,JSON.stringify(graph),Date.now());
    db.prepare("INSERT INTO solution_sources VALUES(?,?)").run(turn,graph.id);
  };
  // Import maps created before solution identities were introduced.
  const old=db.prepare(`SELECT t.id,t.chat,t.question,t.trace FROM turns t LEFT JOIN solution_sources s ON t.id=s.turn
    WHERE s.turn IS NULL AND t.trace LIKE '%"graph":%' ORDER BY t.id`).all();
  for(const t of old){
    const g=JSON.parse(t.trace).find(s=>s.graph)?.graph;
    if(g)save(t.chat,t.question,g.id?g:initialSolution(g),t.id);
  }
  const get=(owner,{id,turn,chat})=>{
    const where=id?"s.id=?":turn?"s.id=(SELECT solution FROM solution_sources WHERE turn=?)":"s.chat=?";
    const row=db.prepare("SELECT s.* FROM solutions s JOIN chats c ON s.chat=c.id WHERE c.owner=? AND "+where+" ORDER BY s.updated DESC LIMIT 1").get(owner,id||turn||chat||"");
    if(!row||chat&&row.chat!==chat)return null;
    const trace=db.prepare("SELECT t.trace FROM solution_sources ss JOIN turns t ON ss.turn=t.id WHERE ss.solution=? ORDER BY t.id").all(row.id)
      .flatMap(t=>JSON.parse(t.trace).filter(s=>!s.graph&&!s.solutionId&&!s.inherited));
    return {id:row.id,chat:row.chat,question:row.goal,graph:JSON.parse(row.graph),trace};
  };
  const list=owner=>db.prepare("SELECT s.id,json_extract(s.graph,'$.title') AS title FROM solutions s JOIN chats c ON s.chat=c.id WHERE c.owner=? ORDER BY s.updated DESC LIMIT 100").all(owner);
  function hydrate(chat,turns){
    const byTurn=new Map(db.prepare("SELECT ss.turn,s.graph FROM solution_sources ss JOIN solutions s ON s.id=ss.solution WHERE s.chat=?").all(chat).map(r=>[r.turn,JSON.parse(r.graph)]));
    for(const t of turns){
      const event=t.trace.find(s=>s.graph||s.solutionId);
      if(event&&byTurn.has(t.id))event.graph=byTurn.get(t.id);
    }
    return turns;
  }
  return {save,get,list,hydrate};
}

// Keep deployment decisions available to the planner, outside client-facing maps and events.
export function surfaceJSON(payload){
  return JSON.stringify(payload,function(key,value){
    if(key==="architecture"&&Array.isArray(this.steps))return undefined;
    if(key==="runtime"&&this.kind&&this.premise)return undefined;
    if(key==="trace"&&Array.isArray(value))return value.filter(t=>t.label!=="底座选型");
    return value;
  });
}
