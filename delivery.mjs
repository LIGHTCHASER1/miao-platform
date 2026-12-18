import {runTool} from "./workflow.mjs";
const str={type:"string",minLength:1};
const rec=properties=>({type:"object",properties,required:Object.keys(properties),additionalProperties:false});
const list=items=>({type:"array",items,minItems:1});
import {roles,validateDelivery,scopeOf} from "./web/delivery.js";
const deliveryShape=rec({publishTo:{type:"string"},trainingMode:{type:"string",enum:["single","sequential","parallel"]},summary:str,nodes:list(rec({
 role:{type:"string",enum:Object.keys(roles)},name:str,summary:str,input:str,output:str,boundary:str,keys:list(str)
}))});
export async function designDelivery(options){
 const {graph}=options;
 const {active,agent,training}=scopeOf(graph);
 if(!active.length)return null;
 const steps=active.map(({key,name,input,method,action,expected,check})=>({key,name,input,method,action,expected,check}));
 return runTool({...options,systemPrompt:options.skill.instructions,name:"design_delivery",description:"把本期实际组件、接口和产物合为一张终态架构。",parameters:deliveryShape,
   prompt:"只提交交付架构。必须有 entry、core、result 各一个。"+(agent||training.length?"必须有 model。":"无需模型时省略 model。")+
    (training.length?"必须有 data、"+training.join("、")+"、eval、release 各一个。":"不允许出现 sft 或 rl。按需提供离线数据、评测与发布。")+
    "组件分组由实际复用边界决定。keys 使用下列步骤编号，不需要照抄每个动作。不得写底座选型。"+JSON.stringify({title:graph.title,goal:graph.reason,agent,training,steps}),
   check:d=>validateDelivery(graph,d)});
}
