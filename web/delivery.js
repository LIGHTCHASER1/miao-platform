// A delivery groups the running system and the offline line by responsibility, not by turn.
export const roles={entry:"输入",core:"业务核心",result:"输出",model:"模型服务",tool:"业务接口",store:"数据与检索",guard:"策略与校验",data:"离线数据",sft:"监督微调",rl:"策略优化",eval:"独立验收",release:"版本发布"};
export function scopeOf(g){
 const active=g.steps.flatMap(s=>s.parts?.length?s.parts:[s]).filter(p=>p.phase!=="later");
 const by=m=>active.filter(p=>p.method===m);
 const has=m=>by(m).length>0||(!active.some(p=>p.method)&&g.primary===m);
 const agent=has("harness"),training=["sft","rl"].filter(has);
 return {active,agent,by,training};
}
export function validateDelivery(g,d){
 const {active,agent,training}=scopeOf(g),allowed=new Map(active.map(p=>[p.key,p]));
 const counts={};
 const required=["entry","core","result",...(agent||training.length?["model"]:[]),...training,...(training.length?["data","eval","release"]:[])];
 if(!Array.isArray(d?.nodes)||typeof d.summary!=="string"||!d.summary.trim())throw Error("需要交付目标与组件");
 const nodes=d.nodes.map(n=>{
  if(!Object.hasOwn(roles,n.role))throw Error("未知组件类型");
  counts[n.role]=(counts[n.role]||0)+1;
  if(["sft","rl"].includes(n.role)&&!training.includes(n.role))throw Error("不能把暂缓训练画入本期架构");
  if(!Array.isArray(n.keys)||!n.keys.length||n.keys.some(k=>!allowed.has(k)))throw Error("组件仅能关联本期给定的步骤编号");
  if(training.includes(n.role)&&!n.keys.some(k=>allowed.get(k).method===n.role))throw Error("训练组件须关联对应训练步骤");
  if(["name","summary","input","output","boundary"].some(k=>typeof n[k]!=="string"||!n[k].trim()))throw Error("填全组件的职责、输入输出和限制");
  return {...n,keys:[...new Set(n.keys)]};
 });
 for(const r of required)if(!counts[r])throw Error("缺少 "+r+" 组件");
 for(const r of Object.keys(counts))if(counts[r]>1&&!["tool","store","guard","model"].includes(r))throw Error("相同职责请合并为一个 "+r);
 if(counts.release&&!counts.eval)throw Error("发布之前必须有验收");
 if(training.length===2&&!["parallel","sequential"].includes(d.trainingMode))throw Error("需要给出两种训练的依赖方式");
 const targets=nodes.filter(n=>["core","model","guard","tool","store"].includes(n.role));
 const target=targets.find(n=>n.name===d.publishTo);
 if(counts.release&&(!target||training.length&&target.role!=="model"))throw Error("publishTo 必须填写实际接收产物的组件名称，训练有产出时填写 model 节点的 name");
 return {summary:d.summary,publishTo:target?.name||"",trainingMode:training.length===2?d.trainingMode:"single",nodes};
}
export function derivedDelivery(g){
 const {active,by,agent,training}=scopeOf(g);
 if(!active.length)return null;
 const nodes=[];
 const add=(role,name,summary,parts,output,boundary)=>{
  const rows=parts?.length?parts:[active[0]];
  nodes.push({role,name,summary,input:rows[0].input||rows[0].action,output:output||rows.map(p=>p.expected).join(" / "),boundary:boundary||rows.map(p=>p.check).join(" / "),keys:rows.map(p=>p.key)});
 };
 const main=agent?by("harness"):active.filter(p=>!["data","eval"].includes(p.method));
 const work=main.length?main:active;
 add("entry","任务输入",work[0].input||work[0].name,[work[0]]);
 add("core",agent?"Agent 业务编排":training.length?"推理服务":"业务处理",work.map(p=>p.name).join(" · "),work);
 add("result","业务输出",work.at(-1).expected,[work.at(-1)]);
 if(agent||training.length)add("model","推理端点","按已核准版本提供推理",work);
 for(const s of g.steps){
   const visible=active.filter(p=>s.parts?.includes(p)&&["harness","serving","baseline"].includes(p.method));
   if(visible.length)add("tool",s.name,visible.map(p=>p.name).join(" · "),visible);
 }
 if(by("data").length||training.length)add("data","数据准备",by("data").map(p=>p.name).join(" · ")||"整理训练输入",by("data").length?by("data"):work);
 for(const r of training)add(r,r.toUpperCase()+" 训练",by(r).map(p=>p.name).join(" · ")||"产出候选模型",by(r));
 if(by("eval").length||training.length)add("eval","离线评测",by("eval").map(p=>p.name).join(" · ")||"独立回放与基线比较",by("eval").length?by("eval"):work);
 if(training.length)add("release","版本管理","验收通过后切换版本",by("eval").length?by("eval"):work,"已验收的模型版本","失败保留原版本。发布门槛需确认。");
 return {summary:g.reason,publishTo:training.length?"推理端点":"",derived:true,trainingMode:training.length===2?"parallel":"single",nodes};
}
