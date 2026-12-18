import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {validateDelivery,scopeOf,derivedDelivery} from "./web/delivery.js";
import {skills} from "./planner.mjs";

const {graph}=JSON.parse(readFileSync("web/hybrid.json","utf8"));
test("Independent diagram skill and hybrid example connect to actual steps",()=>{
 assert.ok(skills.find(s=>s.name==="delivery-architecture")?.instructions.includes("design_delivery"));
 assert.equal(skills.find(s=>s.name==="evidence-map").instructions.includes("design_delivery"),false);
 const d=validateDelivery(graph,graph.delivery);
 assert.deepEqual(scopeOf(graph).training,["sft"]);
 assert.ok(d.nodes.some(n=>n.role==="sft"&&n.keys.includes("S3.1")));
 for(const r of ["model","data","sft","eval","release"]){
  assert.throws(()=>validateDelivery(graph,{...d,nodes:d.nodes.filter(n=>n.role!==r)}));
 }
 const wrong=structuredClone(d);wrong.nodes[0].keys=["S3.2"];assert.throws(()=>validateDelivery(graph,wrong));
});
test("Only current tasks form the offline line",()=>{
 const g=structuredClone(graph);
 for(const p of g.steps.flatMap(s=>s.parts))if(p.method==="sft")p.phase="later";
 assert.equal(scopeOf(g).agent,true);
 assert.deepEqual(scopeOf(g).training,[]);
 assert.throws(()=>validateDelivery(g,g.delivery));
 const d=derivedDelivery(g);assert.equal(d.nodes.some(n=>n.role==="sft"||n.role==="rl"),false);
 assert.equal(d.nodes.some(n=>n.keys.includes("S3.1")),false);
});
test("Training branches require an explicit dependency choice",()=>{
 const g=structuredClone(graph);
 const p=g.steps[2].parts[1];p.method="rl";p.phase="now";
 const d=derivedDelivery(g);
 assert.deepEqual(scopeOf(g).training,["sft","rl"]);
 assert.throws(()=>validateDelivery(g,{...d,trainingMode:"single"}));
 for(const trainingMode of ["parallel","sequential"])assert.equal(validateDelivery(g,{...d,trainingMode}).trainingMode,trainingMode);
});
test("Plain batch analysis has neither an agent nor a training line",()=>{
 const g={primary:"baseline",reason:"预测",steps:[{key:"S1",name:"批次处理",action:"按日处理",expected:"销量",check:"回放",parts:[]}]};
 const d=derivedDelivery(g);assert.equal(scopeOf(g).agent,false);
 assert.deepEqual(validateDelivery(g,d).nodes.map(n=>n.role),["entry","core","result"]);
});
