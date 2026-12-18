import test from "node:test";
import assert from "node:assert/strict";
import {verifiedGraph,needsMap,validateExample} from "./evidence.mjs";
import {makeDraft} from "./web/proposal.js";
const step={name:"验证",action:"实测",basis:"数据",expected:"预测更准",check:"独立集",refs:["E02","E02","W111","unknown"]};
const raw={title:"对照",primary:"baseline",reason:"标签充足",agent:"无需工具",sft:"无示范",rl:"无奖励",steps:[step,step,step]};
test("First business question and later method inquiries request a graph",()=>{
 for(const [text,history,expected] of [["你好",[],false],["我想减少转派",[],true],["再说一次",[{}],false],["SFT 呢",[{}],true],["不要画证据链",[],false]])assert.equal(needsMap(text,null,history,null,"auto"),expected);
});
test("Only returned sources can be linked to a step",()=>{
 const g=verifiedGraph(raw,[{papers:[{id:"E02"}]}]);
 assert.deepEqual(g.steps[0].refs,["E02"]);
 assert.deepEqual(verifiedGraph(raw,[]).steps[2].refs,[]);
 for(const bad of [{steps:[]},{primary:"other"},{reason:""}])assert.throws(()=>verifiedGraph({...raw,...bad},[]));
});
test("Draft is a pending review with a stable private trace link",()=>{
 const g=verifiedGraph(raw,[]),draft=makeDraft(g);
 assert.equal(draft.status,"todo");assert.equal(draft.route,"传统算法");assert.match(draft.description,/预期.*预测更准/);assert.match(draft.description,/验收.*独立集/);assert.ok(draft.description.endsWith("/evidence?solution="+g.id));
});
import {solutionStore} from "./solutions.mjs";
import {DatabaseSync} from "node:sqlite";
test("Follow-ups amend a stage without replacing the solution or unrelated stages",()=>{
 const g=verifiedGraph(raw,[{papers:[{id:"E02"}]}]);
 const patch={...raw,primary:"rl",steps:[{...step,key:"S2",name:"检查引用",refs:["E12"]}]};
 const updated=verifiedGraph(patch,[{papers:[{id:"E12"}]}],g,"S2");
 assert.equal(updated.id,g.id);assert.equal(updated.primary,g.primary);
 assert.deepEqual(updated.steps[2],g.steps[2]);assert.deepEqual(updated.steps[0],g.steps[0]);
 assert.equal(updated.steps[1].name,"检查引用");assert.deepEqual(updated.steps[1].history[0].refs,["E02"]);
 assert.throws(()=>verifiedGraph(patch,[],g,"S1"));
 assert.equal(verifiedGraph({...patch,steps:[{...step,key:"new"}]},[],g).steps[3].key,"S4");
});
test("Solution has one shared map across turns, including legacy links and owner isolation",()=>{
 const db=new DatabaseSync(":memory:");
 db.exec("CREATE TABLE chats(id TEXT PRIMARY KEY,owner TEXT);CREATE TABLE turns(id INTEGER PRIMARY KEY,chat TEXT,question TEXT,trace TEXT);INSERT INTO chats VALUES('c','one')");
 db.prepare("INSERT INTO turns VALUES(1,'c','goal',?)").run(JSON.stringify([{graph:raw}]));
 const store=solutionStore(db),{graph:g}=store.get("one",{turn:1});
 db.prepare("INSERT INTO turns VALUES(2,'c','followup','[]')").run();
 const patch={...raw,steps:[{...step,key:"S1",name:"细化"}]};
 store.save("c","followup",verifiedGraph(patch,[],g),2);
 assert.equal(store.list("one").length,1);
 assert.equal(store.get("one",{turn:1}).graph.steps[0].name,"细化");
 assert.equal(store.get("one",{turn:2}).question,"goal");
 assert.equal(store.get("two",{id:g.id}),null);assert.equal(store.get("one",{chat:"different",id:g.id}),null);
 db.close();
});
const sub=(method,phase="now")=>({...step,method,phase,input:"前置产物",name:method});
test("Current work combines Agent and SFT, while gated RL stays conditional",()=>{
 const graph=verifiedGraph({...raw,primary:"harness",steps:raw.steps.map(s=>({...s,parts:[sub("harness"),sub("sft"),sub("rl","later")]}))},[{papers:[{id:"E02"}]}]);
 assert.deepEqual(graph.methods,["harness","sft"]);
 assert.deepEqual(graph.steps[0].parts[0].refs,["E02"]);
 assert.deepEqual(graph.steps[0].parts.map(p=>p.key),["S1.1","S1.2","S1.3"]);
 assert.equal(makeDraft(graph).route,"Agent + SFT");
 assert.match(makeDraft(graph).description,/有条件/);
 const changed=verifiedGraph({...sub("sft"),action:"检查特殊格式",refs:["E03"]},[{papers:[{id:"E03"}]}],graph,"S1.2");
 assert.deepEqual(changed.steps[0].parts[0],graph.steps[0].parts[0]);
 assert.equal(changed.steps[0].parts[1].history[0].refs[0],"E02");
 assert.deepEqual(changed.changed,["S1.2"]);
 assert.deepEqual(changed.steps[1],graph.steps[1]);
 assert.throws(()=>verifiedGraph(sub("rl"),[],graph,"S1.9"));
});
test("SFT that is waiting for data should not be listed as active",()=>{
 const g=verifiedGraph({...raw,primary:"harness",steps:raw.steps.map(s=>({...s,parts:[sub("data"),sub("sft","later"),sub("eval")]}))},[]);
 assert.deepEqual(g.methods,["harness"]);
 assert.equal(makeDraft(g).route,"Harness");
 assert.throws(()=>verifiedGraph(sub("foo"),[],g,"S1.2"));
});
import {readFileSync} from "node:fs";
test("The hybrid map contains concrete data examples, intermediate records, errors and handoffs",()=>{
 const graph=JSON.parse(readFileSync("web/hybrid.json","utf8")).graph;
 const parts=graph.steps.flatMap(s=>s.parts);
 assert.equal(parts.length,15);
 for(const p of parts){
  const x=validateExample(p.example);
  assert.ok(x.operations.length>=3);assert.notEqual(x.input,x.output);
  assert.throws(()=>validateExample({...x,operations:x.operations.slice(0,2)}));
  assert.throws(()=>validateExample({...x,output:x.input}));
 }
 assert.match(parts.at(-1).example.output,/interaction_pp=-1/);
});
test("The same case study illustrates policy version joins and citation errors",()=>{
 const load=id=>JSON.parse(readFileSync("experiments/step-examples/original-S"+id+".json","utf8"));
 const all=[1,2,3,4,5].flatMap(i=>Object.values(load(i)));
 assert.equal(all.length,16);
 for(const x of all)validateExample(x);
 assert.match(load(1)["S1.3"].output,/R7@v2/);
 assert.match(load(4)["S4.2"].output,/citation_accuracy=0.50/);
});
import {validateFlow,separateLanes} from "./workflow.mjs";
const loadJson=path=>JSON.parse(readFileSync(path,"utf8"));
test("Modules follow responsibilities, including one action and larger groups",()=>{
 const parts=[1,5,2].map((n,i)=>({...step,name:"module"+i,parts:Array.from({length:n},(_,j)=>({...sub("harness"),name:"part"+j}))}));
 const graph=verifiedGraph({...raw,steps:parts},[]);
 assert.deepEqual(graph.steps.map(s=>s.parts.length),[1,5,2]);
});
test("Workflow covers every action with finite retries, forks and outcomes",()=>{
 const graph=loadJson("web/hybrid.json").graph;
 const flow=validateFlow(graph,graph.workflow);
 assert.ok(flow.lanes.some(l=>l.edges.some(e=>e.retries)));
 assert.ok(flow.lanes.some(l=>l.controls.some(c=>c.type==="fork")));
 const invalid=structuredClone(flow);invalid.lanes[0].edges.find(e=>e.retries).retries=0;
 assert.throws(()=>validateFlow(graph,invalid));
 const bad=structuredClone(flow);bad.lanes[0].edges[0].to="typo";
 assert.throws(()=>validateFlow(graph,bad));
 const missing=structuredClone(flow);missing.lanes.pop();
 assert.throws(()=>validateFlow(graph,missing));
 const graph2={steps:[1,2,3,4,5].map(i=>({parts:Object.keys(loadJson("experiments/step-examples/original-S"+i+".json")).map(key=>({key}))}))};
 const live=loadJson("experiments/workflows/original-flow.json");
 assert.equal(validateFlow(graph2,live).lanes.length,5);
 const [a,b]=live.lanes.slice(-2);
 const split=separateLanes({lanes:[{...a,controls:[...a.controls,...b.controls],edges:[...a.edges,...b.edges]}]});
 assert.equal(split.lanes.length,2);
 const wrong=structuredClone(live);
 wrong.lanes[1].edges.find(e=>e.when.includes("仍失败")).to="publish";
 assert.throws(()=>validateFlow(graph2,wrong));
});
import {compileFlow} from "./workflow.mjs";
test("Compile a model plan with one fork, bounded retry and conditional fallback",()=>{
 const graph={steps:[{parts:["read","search","handoff","verify"].map(key=>({key,name:key}))}]};
 const plan={lanes:[{name:"接入",start:"read",trigger:"请求",outcome:"完成",stages:[
   {work:["read","search"],decision:"能否核对",pass:"结果完整",cases:[{when:"超时",retries:2,via:["handoff"],end:"转人工"}]},
   {work:["verify"],cases:[]}
 ]}]};
 const lane=compileFlow(graph,plan).lanes[0];
 assert.deepEqual(lane.controls.map(c=>c.type),["fork","join","decision","end","end"]);
 assert.equal(lane.edges.find(e=>e.retries===2).to,lane.start);
 assert.match(lane.edges.find(e=>e.to==="handoff").when,/耗尽/);
 plan.lanes[0].stages[0].cases[0].via=["read"];
 assert.throws(()=>compileFlow(graph,plan));
});
