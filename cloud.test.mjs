import {linkEvidence} from "./planner.mjs";
import {replay,describe,toolsFor} from "./agent-tools.mjs";
import {fromWork} from "./paper-search.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {cloudSummary,cloudHistory,planError,profileFile,modelId,endpoint} from "./planner.mjs";
test("Cloud summaries omit example rows, text labels and conflicting label values",()=>{
 const p=profileFile("demo.csv","text,label\nsecret-a,private-one\nsecret-a,private-two");
 const s=cloudSummary(p);
 assert.equal(s.rows,2);
 assert.equal(s.conflictingGroups,1);
 assert.doesNotMatch(JSON.stringify(s),/secret|private/);
 assert.equal(cloudSummary(null),null);
 const b=cloudSummary(profileFile("demo.csv","text,label\na,1\nb,0"));
 assert.deepEqual(b.distribution[0].counts,[["1",1],["0",1]]);
});
test("Chat context is restricted to recent matching provider turns",()=>{
 const q={model:modelId,question:"next",answer:"answer"};
 const history=cloudHistory([{model:"Qwen2.5-VL-3B-Instruct",question:"old",answer:"sensitive"},q]);
 assert.equal(history.length,2);
 assert.doesNotMatch(JSON.stringify(history),/sensitive/);
 assert.equal(cloudHistory(Array(10).fill(q)).length,12);
 assert.equal(endpoint,"https://api.deepseek.com");
});
test("Provider errors do not leak raw messages",()=>{
 assert.match(planError("402 insufficient balance"),/余额/);
 assert.match(planError("401 error"),/认证/);
 assert.doesNotMatch(planError("details secret"),/secret/);
});
test("Evidence must be retrieved to receive a citation number",()=>{
 const trace=[{papers:[{id:"E03"},{id:"W234567"}]}];
 const out=linkEvidence("[E03] [W234567] [W99999] [E03]",trace);
 assert.equal(trace[0].papers[1].citation,2);
 assert.equal(out.match(/ref=E03/g).length,2);
 assert.match(out,/openalex.org\/W234567/);
 assert.doesNotMatch(out,/W99999/);
 assert.equal(fromWork({id:"https://openalex.org/W123",is_retracted:true}),null);
 assert.ok(!toolsFor({skills:[]}).some(t=>t.name==="search_openalex"));
});
test("Daily Top-K uses the requested window, order and missing policy",()=>{
 const data=[{d:"2026-09-15",x:4,y:1},{d:"2026-09-16",x:1,y:0},{d:"2026-09-16",x:3,y:1},{d:"2026-09-16",x:"?",y:0}];
 const args={date_field:"d",target:"y",rank_by:["-x"],k:1,last_days:1};
 const a=replay(data,args);
 assert.equal(a.hits,1);assert.equal(a.candidates,3);assert.equal(a.selected,1);
 assert.equal(replay(data,{...args,rank_by:["x"]}).hits,0);
 assert.throws(()=>replay(data,{...args,rank_by:["y"]}));
 assert.equal(describe(data,["x"])[0].missing,1);
});
