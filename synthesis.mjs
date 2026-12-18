import {readFileSync} from "node:fs";
const read=name=>JSON.parse(readFileSync(new URL("./research/"+name+".json",import.meta.url),"utf8"));
export const designs=read("designs");
export function designChallenge(scene,question,profile){
  const constraints=[];
  if(profile?.pairs?.conflicts)constraints.push("同一输入存在冲突目标，先设计一个追加观察来区分歧义，不得改写训练标签来假装解决。");
  if(/不能.*人工|无人工|不增加人/.test(question))constraints.push("不能增加人工操作。");
  if(/一次|一轮/.test(question))constraints.push("遵守用户对交互和调用次数的限制。");
  const angles={
    shop:"如果请求超时后又重试，怎样从已提交的动作辨别用户的新意图和重复事件？设计一次无需人工的判断，避免二次写入。",
    tickets:"选择一对最易混淆的队列。只允许追问一个问题，给出原话和两种回答对应的不同分派动作。不能用真实标签作为判断输入。",
    math:"不能使用测试集答案。构造一个能区分背公式与量纲理解的具体新题型，挑出值得训练的失败组，并说明何时退回工具。",
    docs:"让过期文档和当前文档在同一条款上冲突，怎样依据适用日期选择证据或拒答？",
    preference:"控制长度和事实相同但礼貌程度不同。如何筛掉仅靠复述用户问题获得高分的偏好对？",
    code:"给出补丁恰好通过已知测试但破坏另一个调用方的例子，如何用一个新观察发现问题？"
  };
  if(scene)constraints.push(angles[scene.id]);
  if(/OCR|扫描件/i.test(question))constraints.push("金额识别可疑时，能否用合计与明细的差异来选择小数点位置？解释何时拒绝自动修正。");
  return constraints.join("\n");
}
const direct=read("math-pilot"),formula=read("math-formula");
const d=direct.groups.flat(), f=formula.groups.flat();
if(d.length!==f.length || !d.length || d.some((r,i)=>r.question!==f[i].question || r.truth!==f[i].truth)) throw Error("Unpaired math pilot");
export const pilot={model:direct.model,groups:direct.groups.length,n:d.length,direct:d.filter(r=>r.correct).length,formula:f.filter(r=>r.correct).length,tool:f.filter(r=>r.tool_correct).length};
export const pilotNote="A100 上用 "+pilot.model+" 测了 "+pilot.groups+" 组同一算术模板的变体。直接答对 "+pilot.direct+"/"+pilot.n+"，列式后模型自己算对 "+pilot.formula+"/"+pilot.n+"，对同一批算式做程序重算答对 "+pilot.tool+"/"+pilot.n+"。列式提示包含格式示例。这里只验证了重算，对变题核查和训练增益尚无结论。";
export function inspectPairs(rows,columns){
  const x=columns.find(k=>/^(text|prompt|input|question|query|problem|instruction|文本|问题|输入)$/i.test(k));
  const y=columns.find(k=>/^(ground_truth|label|answer|output|intent|target|class|标签|答案|意图)$/i.test(k));
  if(!x||!y)return null;
  const first=new Map(), conflicts=new Set();
  for(const r of rows){
    if(r[x]==null||r[y]==null)continue;
    const key=String(r[x]).trim().normalize("NFKC").replace(/\s+/g," ");
    if(!key||typeof r[x]==="object")continue;
    const val=JSON.stringify(r[y]);
    if(!first.has(key))first.set(key,val);
    else if(first.get(key)!==val)conflicts.add(key);
  }
  const options=new Set();
  if(conflicts.size){
    const key=conflicts.values().next().value;
    for(const r of rows){
      if(typeof r[y]!=="string"||String(r[x]??"").trim().normalize("NFKC").replace(/\s+/g," ")!==key)continue;
      const value=r[y].trim();
      if(value && value.length<21 && /^[\p{L}\p{N}_ -]+$/u.test(value))options.add(value);
      if(options.size>4)break;
    }
  }
  return {x,y,conflicts:conflicts.size,unique:first.size,options:[...options].slice(0,4)};
}
export function summary(profile){
  if(!profile)return "尚未上传样本，先用脱敏失败案例验证以下假设。";
  const pairs=profile.pairs;
  const lines=["附件 "+profile.rows+" 条，完全重复 "+profile.duplicates+" 条，缺失单元格 "+profile.fields.reduce((n,f)=>n+f.missing,0)+" 个。"];
  if(pairs?.conflicts)lines.push("发现 "+pairs.conflicts+" 组规范化后相同输入对应多个目标。先核对上下文缺失或标注冲突，相关记录暂不用于训练。");
  if(profile.rows-profile.duplicates<30)lines.push("这里只把小样本用于检查流程，无法据此判断泛化收益。");
  return lines.join("");
}
export const schema={type:"object",additionalProperties:false,properties:Object.fromEntries(
  ["risk","signal","action","ablation","reject","counterexample"].map(k=>[k,{type:"string"}])),required:["risk","signal","action","ablation","reject","counterexample"]};
export function designIntro(scene,profile){
  const idea=designs[scene?.id];
  const lines=["## "+(idea?idea.title:"从业务失败样本设计实验"),summary(profile)];
  if(idea){
    lines.push("**问题缺口**　"+idea.gap,"**项目假设**　"+idea.blend+idea.mechanism,"**如何决策**　"+idea.decision);
    if(scene.id==="math")lines.push("**独立小样本观察**　"+pilotNote);
  }
  return lines.join("\n\n");
}
export function formatVariant(raw,profile=null,scene=null,question=""){
  const obj=JSON.parse(raw), labels={risk:"要区分的错误",signal:"观察信号",action:"新增干预",ablation:"消融实验",reject:"放弃条件",counterexample:"模型提出的反例（需复核）"};
  const pairs=profile?.pairs;
  if(pairs?.conflicts){
    const values=pairs.options||[];
    const prompt=values.includes("物流")&&values.includes("退款")?
      "只问一次“你等的是包裹送达，还是退款到账？”明确是包裹才派物流，明确是款项才派退款。":
      "从相互冲突的标签定义中找一个能排除候选项的条件，只询问这个条件。";
    obj.risk=values.length>1?"同一输入对应「"+values.join("」「")+"」。只看原始文本无法唯一决定目标。":"相同输入对应不同目标，直接训练可能强化错误关联。";
    obj.signal="按规范化输入分组，先标出 "+pairs.conflicts+" 个冲突组。新增信息必须在预测时可获得，不能读取真实标签。";
    obj.action=scene?.id==="tickets"?(/不允许追问|不能追问|禁止追问|不追问/.test(question)?"禁止追问时只查授权范围内的最近业务事件，事件无法唯一确定时保留未分派状态。":prompt+"仍有歧义时不强派。把澄清前后作为一组样例，用于训练是否需要追问。"):
      "隔离冲突组，复核原始记录并补采区分条件。重新分组后只有唯一可核验目标的样本进入训练和判分。";
    obj.ablation="按来源实体隔离留出集。在同一覆盖率下比较加入区分条件与不加入时的错误率，单列冲突组。";
    obj.reject="若冲突组错误率未降低，或新增交互超出预算，就停用自动决策，保留无法确定的记录。";
  }else if(scene?.id==="shop" && /重复|并发|超时|重试/.test(question)){
    obj.signal="需记录业务请求号、订单号、金额、收款方、前次提交状态和用户确认版本。";
    obj.action="按请求号查已提交记录。若金额和收款方均匹配则回放原结果，若条件变化则作废旧提案并重新确认。状态未知时只查账，不发起第二笔退款。";
    obj.ablation="保留鉴权和幂等约束，仅移除结果回放。固定人工预算回放超时重试，比较重复追问率和未决请求时长。";
    obj.reject="若出现重复付款、错误披露或未决请求持续时间增加，则退回只查账流程。";
  }else if(/OCR|扫描件/i.test(question)&&/金额/.test(question)&&/小数点/.test(question)){
    obj.signal="需要独立可信的总额与其余明细。统一币种和最小货币单位，计算总额减去其他行后的差值。";
    obj.action="对可疑数字串枚举合法小数点位置，保留与差值一致的候选。仅有唯一候选且与原图局部复读一致时才标为建议值，其余保留原值并标记复核。";
    obj.ablation="按合同模板隔离，固定复读预算，对比带与不带合计约束的错误修正率，加入税费和折扣反例。";
    obj.reject="若误改原本正确的金额变多，或总额和明细来自同一错误识别链路，就停用自动建议。";
  }
  return "## 针对本次输入的设计变体 · 待验证\n\n"+Object.entries(labels).map(([k,v])=>{
    if(typeof obj[k]!=="string" || !obj[k].trim())throw Error("Incomplete proposal");
    return "- **"+v+"**　"+obj[k].replace(/[\n\r<>\[\]#`*]/g," ").trim();
  }).join("\n");
}
export function validation(scene){
  const idea=designs[scene?.id];
  return idea?"## 如何验证项目假设\n\n"+idea.control+"\n\n**放弃条件**　"+idea.reject:
    "## 如何验证\n\n先用现有流程做基线，按业务实体隔离留出集，在相同数据、人工和推理预算下只切换新增干预。若主指标没有改善或关键错误增加，回退基线。";
}
