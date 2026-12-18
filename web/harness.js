export const grounds={requirement:"业务约束",engineering:"工程判断",data:"数据分析",hypothesis:"设计假设"};
export function basisLabel(s){
 return grounds[s.ground?.kind]||"方案理由";
}

export function nodeContext(g,key){
 const parts=g.steps.flatMap(m=>[m,...(m.parts||[])]);
 const lanes=g.workflow?.lanes||[];
 const nodes=new Map([...parts.map(p=>[p.key,p]),...lanes.flatMap(l=>l.controls.map(c=>[c.id,c]))]);
 let current=nodes.get(key);
 if(key==="@root")current={name:"本期技术组合",agent:g.agent,sft:g.sft,rl:g.rl,modules:g.steps.map(s=>[s.name,s.action])};
 if(!current)return null;
 const {history,parts:children,...target}=current;
 if(children)target.parts=children.map(({key,name,action,basis})=>({key,name,action,basis}));
 const parent=g.steps.find(m=>m.parts?.some(p=>p.key===key));
 const lane=lanes.find(l=>l.edges.some(e=>e.from===key||e.to===key));
 const adjacent=lane?.edges.filter(e=>e.from===key||e.to===key).map(e=>{
   const p=nodes.get(e.from===key?e.to:e.from);
   return {...e,name:p?.name,action:p?.action||p?.rule,check:p?.check};
 });
 // Include sibling branches: an input can be supplied only by a different branch.
 const scope=new Set(children?.map(p=>p.key)||[key]);
 const flows=lanes.filter(l=>l===lane||l.edges.some(e=>scope.has(e.from)||scope.has(e.to))).map(l=>{
   const ids=[...new Set(l.edges.flatMap(e=>[e.from,e.to]))];
   return {name:l.name,trigger:l.trigger,steps:ids.map(id=>{
     const p=nodes.get(id);
     return [id,p?.name,p?.input,p?.rule||p?.action];
   }),edges:l.edges.map(e=>[e.from,e.to,e.when,e.retries])};
 });
 return {key,target,parent:parent?.name,trigger:lane?.trigger,adjacent,route:g.reason,flows};
}
