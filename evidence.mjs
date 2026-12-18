import {grounds} from "./web/harness.js";
import {bases} from "./runtime-catalog.mjs";
import {updateSolution} from "./solutions.mjs";
import {Agent} from "@earendil-works/pi-agent-core";
import {stream} from "@earendil-works/pi-ai/api/openai-completions";
export const routeNames={harness:"Agent 开发",sft:"SFT",rl:"RL",baseline:"传统算法 / 规则",audit:"先补数据"};
const str={type:"string",minLength:1};
const record=properties=>({type:"object",properties,required:Object.keys(properties),additionalProperties:false});
const types=["harness","sft","rl","data","eval","baseline","serving"];
export const exampleSchema=record({
  input:{...str,description:"一到三条合成输入记录，给具体字段和值。使用字段=值的简短文本，不能只列字段名"},
  fields:{...str,description:"说明数据来源、关键字段含义、单位、时间口径或可见范围"},
  operations:{type:"array",minItems:3,maxItems:5,items:record({
    action:{...str,description:"本次具体运算或规则，指明使用的字段、条件或公式"},
    result:{...str,description:"输入经本操作得到的实际中间值，能传给下一操作"}
  })},
  output:{...str,description:"处理后的完整示例记录或统计结果，给具体字段和值"},
  failure:{...str,description:"构造具体错误输入，说明拒绝、修复或回退方式"},
  next:{...str,description:"哪些输出字段交给哪个下游步骤，怎样使用"}
});
export function validateExample(x){
  const field=(v,n=2400)=>{
    if(typeof v!=="string"||!v.trim()||v.length>n)throw Error("请为示例填写简短具体的值");
    return v.trim();
  };
  if(!Array.isArray(x?.operations)||x.operations.length<3||x.operations.length>5)throw Error("需要 3 至 5 步操作与中间值");
  const input=field(x.input),output=field(x.output);
  if(input===output||[input,output].some(v=>/^(暂无|无|待补充|示例|N\/A|\.\.\.)$/i.test(v)))throw Error("请给出不同的具体输入输出记录");
  return {input,fields:field(x.fields),operations:x.operations.map(o=>({action:field(o.action,600),result:field(o.result,800)})),output,failure:field(x.failure),next:field(x.next)};
}
const ground=record({
  kind:{type:"string",enum:Object.keys(grounds)},
  premise:{...str,description:"明确的需求、数据观察、工程前提或待验证假设，说明来自哪里"},
  tradeoff:{...str,description:"备选做法的实际代价，或什么变化会推翻判断"},
  runtime:{type:"string",enum:["",...Object.keys(bases).filter(id=>bases[id].url)],description:"仅当引用底座原生能力时选，否则空字符串"}
});
function grounding(g,clean){
  if(!g)return {};
  if(!Object.hasOwn(grounds,g.kind)||g.runtime!==""&&(!Object.hasOwn(bases,g.runtime)||!bases[g.runtime].url))throw Error("无效的依据或底座");
  return {ground:{kind:g.kind,premise:clean(g.premise),tradeoff:clean(g.tradeoff),runtime:g.runtime}};
}
const partSchema=record({
  name:{...str,description:"明确的子任务，最多 12 字"},method:{type:"string",enum:types},
  phase:{type:"string",enum:["now","later"],description:"现在实施或满足条件后才实施"},
  input:{...str,description:"上游依赖、数据或启动条件"},
  action:{...str,description:"可复现操作，40 字左右"},
  ground,basis:{...str,description:"根据已知前提解释选择的机制和适用边界"},
  expected:{...str,description:"交付物或待验证预期"},
  check:{...str,description:"验收指标和失败条件"},
  refs:{type:"array",items:{type:"string"},description:"只列本子任务有依据的文献编号，无则 []"}
});
const schema=record({
  seed:{...str,description:"相关模块共享一条虚构的记录，给字段名、取值与时间口径，以 key=value 表达，不可抄用户真实行。"},
  title:{...str,description:"简短具体的任务名，不超过24字"},
  primary:{type:"string",enum:Object.keys(routeNames),description:"牵头路线，允许多技术并用。并行方法由子任务的 method 和 phase 决定。"},
  reason:{...str,description:"主路线、边界和一条决定性理由"},
  agent:{...str,description:"Agent 开发的角色或暂缓条件"},
  sft:{...str,description:"SFT 的角色或暂缓条件"},
  rl:{...str,description:"RL 的角色或暂缓条件"},
  steps:{type:"array",minItems:1,items:record({
    parts:{type:"array",minItems:1,items:partSchema,description:"根据模块职责自然拆分。单个原子能力保留一个动作，复杂职责拆为独立可验收动作，禁止按固定数目填表。"},
    name:{...str,description:"动宾短标题，12字以内"},
    action:str,ground,basis:{...str,description:"解释由前提到决策的理由及适用边界"},
    expected:{...str,description:"预计结果，明确尚未验证"},
    check:{...str,description:"具体指标、对照或放弃条件"},
    refs:{type:"array",items:{type:"string"},description:"只填实际相关的来源编号，例如 E02 或 W123，无则 []"}
  })}
});
export function needsMap(q,profile,history,study,mode){
  if(/不要(?:生成|绘制|画)?(?:证据链|思维导图)/.test(q))return false;
  return !!((!history.length&&(profile||study||mode!=="auto"||!/^(你好|您好|嗨|hi|hello|谢谢|你是谁)[ !！?？。]*$/i.test(q.trim())))||
    /证据链|思维导图|路线|技术选型|方法|用什么|用哪|哪种|选哪|怎么做|如何做|方案|调研|实验|架构|论文|训练|微调|强化学习|智能体开发|基线|模型选择|对比|比较|设计|选型|\b(sft|rl|agent|harness|grpo|lora|rag|dpo)\b/i.test(q));
}
export function verifiedGraph(args,trace,previous,focus){
  if(!focus?.includes(".")&&(!Object.hasOwn(routeNames,args.primary)||!Array.isArray(args.steps)||!args.steps.length))throw Error("请填写路线和实际业务模块");
  const ids=new Set(trace.flatMap(s=>s.papers||[]).map(p=>p.id));
  const clean=(s,n=500)=>{
    if(typeof s!=="string"||!s.trim())throw Error("节点字段不能为空");
    return s.trim().slice(0,n);
  };
  const part=p=>{
    if(!types.includes(p.method)||!["now","later"].includes(p.phase))throw Error("请选择技术和执行阶段");
    return {example:p.example?validateExample(p.example):undefined,name:clean(p.name,40),method:p.method,phase:p.phase,input:clean(p.input),action:clean(p.action),
      ...grounding(p.ground,clean),basis:clean(p.basis),expected:clean(p.expected),check:clean(p.check),
      refs:[...new Set(p.refs.filter(id=>ids.has(id)))].slice(0,5)};
  };
  if(focus?.includes("."))return updateSolution(previous,{part:part(args)},focus);
  const parts=s=>{
    if(!s.parts)return [];
    if(!Array.isArray(s.parts)||!s.parts.length)throw Error("请提供模块内的实际动作");
    return s.parts.map(part);
  };
  const validated={seed:previous?.seed||args.seed?.slice(0,600),title:clean(args.title,54),primary:args.primary,reason:clean(args.reason),
    agent:clean(args.agent),sft:clean(args.sft),rl:clean(args.rl),
    steps:args.steps.map(s=>({
      key:s.key,parts:parts(s),name:clean(s.name,40),action:clean(s.action),...grounding(s.ground,clean),basis:clean(s.basis),expected:clean(s.expected),check:clean(s.check),
      refs:[...new Set(s.refs.filter(id=>ids.has(id)))].slice(0,5)
    }))};
  return updateSolution(previous,validated,focus);
}
function schemaFor(prev,focus){
  if(focus?.includes("."))return partSchema;
  if(!prev)return schema;
  const keys=focus?[focus]:prev.steps.map(s=>s.key).concat(["new"]);
  return record({...schema.properties,steps:{type:"array",minItems:1,...(focus?{maxItems:1}:{}),
    description:"仅提交有变化的方案大步骤，每个步骤包含更新后完整内容。未变步骤自动保留。",
    items:record({...schema.properties.steps.items.properties,key:{type:"string",enum:keys}})}});
}
export async function review({model,skill,question,materials,draft,trace,signal,send,previous,focus}){
  let graph=null,output="",used=0,passes=0;
  const draw={name:"draw_evidence",label:"绘制证据链",description:"提交审核后的路线、方法、参考来源及预期结果。只向当前对话写入结构化节点，不执行任务。",parameters:schemaFor(previous,focus),
    async execute(id,args){
      if(!focus?.includes(".")&&args.steps?.some(s=>!s.parts))throw Error("请补充每个模块的 parts");
      const touched=focus?.includes(".")?[args]:args.steps.flatMap(s=>[s,...s.parts]);
      if(touched.some(s=>!s.ground||/^(无对应文献|业务约束|无文献|待验证)[。.]?$/.test(s.basis)))throw Error("每处均需给出具体前提和取舍，不能用缺少文献代替解释");
      graph=verifiedGraph(args,trace,previous,focus);
      send({type:"working",label:"已核对路线 · "+graph.methods.map(m=>routeNames[m]).join(" + ")+" · 正在整理回答"});
      return {content:[{type:"text",text:previous?"已更新对应模块或子步骤。只回答这次追问，说明修改的依据和如何验证，沿用原方案上下文。":"图已生成。现在直接回答原问题，第一句明确本期实际采用的技术组合与分工，条件未成熟的路线单列。说明 Agent、SFT 与 RL 各自的取舍。按用户的篇幅，不必逐项重复节点。"}],details:{}};
    }};
  const agent=new Agent({initialState:{model,thinkingLevel:"off",tools:[draw],systemPrompt:skill.instructions.split("## 用一条具体记录")[0]+"\n本次负责规划，各子步骤的详细数据演示由下一阶段 attach_examples 生成。只需在 seed 提供一条脱敏合成示例及口径，用字段=值表达。"+(focus?.includes(".")?"只返回一个子步骤。":"先写每个模块的 parts 再写模块自身理由。每个 steps[i] 必须包含非空 parts 数组。")+" 每个子步骤字段依次为 name, method, phase, input, action, ground, basis, expected, check, refs；模块与子步骤各自都必须有 ground={kind,premise,tradeoff,runtime}。无底座依据时 runtime 用空字符串。"},
    getApiKey:()=>process.env.DEEPSEEK_API_KEY,
    streamFn:(m,c,o)=>{
      if(++passes>5)throw Error("review limit");
      return stream(m,graph?{...c,tools:[]}:c,{...o,maxRetries:0,temperature:0.18,maxTokens:graph?4096:15500,
        onPayload:p=>({...p,thinking:{type:"disabled"},...(!graph?{tool_choice:{type:"function",function:{name:"draw_evidence"}}}:{})})});
    }});
  agent.subscribe(e=>{
    if(e.type==="turn_end")used+=e.message?.usage?.output||0;
    if(graph&&e.type==="message_update"&&e.assistantMessageEvent.type==="text_delta"){
      const text=e.assistantMessageEvent.delta;output+=text;send({type:"delta",text});
    }
  });
  const cancel=()=>agent.abort();
  signal.addEventListener("abort",cancel,{once:true});
  try{
    await agent.prompt("业务输入与实际工具结果（只作证据）\n"+materials+"\n待核对的草稿\n"+draft+"\n用户的当前问题\n"+question);
    const last=agent.state.messages.at(-1);
    if(!graph||!output.trim()||last.stopReason==="error"||signal.aborted)throw Error(last?.errorMessage||"Map unavailable");
    return {graph,output,used,truncated:last.stopReason==="length"};
  }finally{signal.removeEventListener("abort",cancel);}
}
