import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {threads,discussionContext} from "./discussion.mjs";
import {nodeContext} from "./web/harness.js";
import {verifiedGraph} from "./evidence.mjs";
const demo=JSON.parse(readFileSync("web/hybrid.json","utf8"));
test("Read-only discussions retain per-user and per-node context without changing the plan",()=>{
 const db=new DatabaseSync(":memory:"),t=threads(db);
 t.add("a","S1","why?","yes");t.add("a","S1","what?","no");
 assert.equal(t.read("a","S1")[1].answer,"no");assert.equal(t.read("b","S1").length,0);assert.equal(t.read("a","S2").length,0);
 db.close();
});
test("Discussion anchors cover route, modules, steps and control nodes",()=>{
 const g=demo.graph,copy=JSON.stringify(g);
 for(const key of ["@root",...g.steps.flatMap(s=>[s.key,...s.parts.map(p=>p.key)]),...g.workflow.lanes.flatMap(l=>l.controls.map(c=>c.id))]){
   assert.ok(nodeContext(g,key).target.name);
 }
 const d=nodeContext(g,"d_order");
 assert.ok(d.adjacent.some(e=>e.retries===1));
 assert.ok(d.adjacent.some(e=>e.to==="d_order"));
 assert.equal(nodeContext(g,"@base/pi"),null);assert.equal(d.architecture,undefined);assert.equal(nodeContext(g,"absent"),null);
 assert.equal(copy,JSON.stringify(g));
});
test("Reasons survive missing papers. Only catalogued runtimes and cited sources are accepted",()=>{
 const g=structuredClone(demo.graph);const a=g.steps[0].parts[0];a.refs=["E02"];a.ground.runtime="pi";
 const c=discussionContext({...demo,graph:g},a.key,[{id:"E02",title:"ok"},{id:"E99",title:"other"}]);
 assert.deepEqual(c.sources.map(p=>p.id),["E02"]);
 const p=verifiedGraph(g,[]).steps[0].parts[0];
 assert.equal(p.refs.length,0);assert.deepEqual(p.ground,a.ground);
 a.ground.runtime="constructor";assert.throws(()=>verifiedGraph(g,[]));
});

test("A question about an early exit can see dependencies on the alternative branch",()=>{
 const g=demo.graph;
 const perm=nodeContext(g,"d_perm");
 assert.ok(perm.flows.some(l=>l.steps.some(([id])=>id==="d_order")));
 assert.ok(!perm.flows.some(l=>l.steps.some(([id])=>id==="end_sft")));
});

import {surfaceJSON} from "./solutions.mjs";
import {makeDraft} from "./web/proposal.js";
test("Runtime pre-analysis stays internal for current and historical plans",()=>{
 const graph=structuredClone(demo.graph);
 graph.architecture={choice:"privateRuntime",options:{privateRuntime:{name:"privateRuntime"}}};
 graph.steps[0].ground.runtime="privateRuntime";
 const trace=[{label:"底座选型",summary:"privateRuntime"},{label:"绘制证据链",graph}];
 const visible=surfaceJSON({graph,trace});
 assert.ok(!visible.includes("privateRuntime"));
 assert.equal(JSON.parse(visible).trace.length,1);
 assert.equal(JSON.parse(visible).graph.steps[0].ground.premise,graph.steps[0].ground.premise);
 assert.ok(!makeDraft(graph).description.includes("privateRuntime"));
 assert.equal(graph.architecture.choice,"privateRuntime");
});
