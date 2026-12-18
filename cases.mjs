import {readFileSync} from "node:fs";
import {catalog} from "./research.mjs";
function read(name){return JSON.parse(readFileSync(new URL("./labs/"+name+".json",import.meta.url),"utf8"));}
const {sources,cases}=read("catalog"),bench=read("bench");
export const lab={asOf:"2026-12-15",environment:bench.environment,
  sources:Object.fromEntries(Object.entries(sources).map(([k,v])=>[k,{...v,...bench.sources[k]}])),
  cases:cases.map(c=>({...c,...bench.cases[c.id]}))};
export function example(id,row){
  const c=lab.cases.find(c=>c.id===id);
  return c&&row!=null?{...c,selected:c.samples.find(r=>r.row===row)}:c;
}
export function evidenceFor(c){
  return {items:c.refs.map(id=>({p:catalog.papers.find(p=>p.id===id)}))};
}
export function observed(c){
  const src=lab.sources[c.source];
  return src.dataset+" · "+c.metric+" "+c.flagged+"/"+c.n+"（"+(100*c.flagged/c.n).toFixed(1)+"%）。"+c.scope;
}
export function caseIntro(c){
  const src=lab.sources[c.source];
  return ["## "+c.title+" · 开放实验","**实测切片**　"+observed(c),
    "**进一步核对**　"+c.finding,"**基线**　"+src.method,"**适用边界**　"+src.limit,
    "**待验证设计**　"+c.idea,
    "[核对样本"+(c.selected?" #"+c.selected.row:"")+"](/cases?id="+c.id+(c.selected?"&row="+c.selected.row:"")+") · ["+src.dataset+" 原始数据]("+src.url+")"].join("\n\n");
}
export function casePrompt(c){
  const s=lab.sources[c.source];
  return [observed(c),s.limit,"基线统计："+JSON.stringify(c.stats),"进一步核对："+c.finding,"候选假设："+c.idea,"备选机制："+c.alternative,
    "一个诊断用例："+JSON.stringify(c.selected||c.samples[0]).slice(0,540),
    "对照："+c.control,"禁止把评测标签作为决策输入。以选中记录为例，寻找能推翻备选机制的反例，禁止复述已有指标或虚构测量值。"].join("\n");
}
