export const routes={harness:"Agent 开发",sft:"SFT",rl:"RL",baseline:"传统算法 / 规则",audit:"先补数据"};
export const methodNames={harness:"Agent",sft:"SFT",rl:"RL",baseline:"算法",audit:"数据",data:"数据",eval:"评测",serving:"部署"};
export const methods=g=>g.methods?.length?g.methods:[g.primary];
export const routeLabel=g=>methods(g).map(m=>routes[m]).join(" + ");
export const allSteps=g=>g.steps.flatMap(s=>[s,...(s.parts||[])]);
export function makeDraft(g){
  const route=methods(g).length>1?methods(g).map(m=>methodNames[m]).join(" + "):{harness:"Harness",baseline:"传统算法",sft:"SFT",rl:"RL",audit:"数据"}[g.primary];
  const steps=g.steps.map((s,i)=>[i+1+". "+s.name+"　"+s.action.slice(0,108),...(s.parts||[]).map((p,j)=>"  "+(i+1)+"."+(j+1)+"  "+methodNames[p.method]+(p.phase==="later"?"（有条件）":"")+" · "+p.name+" → "+p.expected.slice(0,32)),"预期　"+s.expected.slice(0,50),"验收　"+s.check.slice(0,95),[...new Set([s,...(s.parts||[])].flatMap(p=>p.refs))].join(" · ")].filter(Boolean).join("\n"));
  return {title:g.title,route,status:"todo",description:[routeLabel(g)+" · "+g.reason.slice(0,250),...steps].join("\n\n").slice(0,4870)+"\n\n/evidence?solution="+g.id};
}
export async function preview(g){
  const res=await fetch("/api/evidence?solution="+encodeURIComponent(g.id));
  if(!res.ok){alert("无法读取最新方案，请刷新后重试。");return;}
  const latest=(await res.json()).graph;
  sessionStorage.setItem("pi-task",JSON.stringify(makeDraft(latest)));
  location.assign("/tasks?draft=1");
}
