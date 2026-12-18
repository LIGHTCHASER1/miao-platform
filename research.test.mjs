import test from "node:test";
import assert from "node:assert/strict";
import {catalog,searchPapers,retrieve,notesOf,contextOf} from "./research.mjs";
import {chooseRoute} from "./planner.mjs";
const {papers,scenes}=catalog;
test("Evidence has unique IDs, versioned sources, locators, limits and no orphan papers",()=>{
  for(const k of ["id","version"])assert.equal(new Set(papers.map(p=>p[k])).size,papers.length);
  for(const p of papers){
    assert.match(p.id,/^E\d{2}$/);
    assert.match(p.version,/^\d{4}\.\d{5}v\d+$/);
    assert.ok(p.quote && p.author && p.claim && p.limit && p.title);
    assert.ok(scenes.some(s=>s.edges.some(e=>e.ref===p.id)));
  }
  assert.doesNotMatch(JSON.stringify(catalog),/[<>]/);
});
test("All graph branches round-trip to model context and versioned citations",()=>{
  for(const s of scenes){
    assert.equal(new Set(s.edges.map(e=>e.ref)).size,3);
    for(const edge of s.edges){
      const ev=retrieve({question:s.question,route:s.route,sceneId:s.id,ref:edge.ref});
      assert.equal(ev.items[0].p.id,edge.ref);
      assert.equal(ev.items.length,3);
      for(const {p,edge} of ev.items){
        assert.ok(contextOf(ev).includes(p.claim));
        assert.ok(notesOf(ev).includes("/abs/"+p.version));
        assert.ok(notesOf(ev).includes(edge.metric));
      }
    }
  }
});
test("Keyword retrieval supports English, Chinese, identifiers and empty results",()=>{
  for(const [q,id] of [["GRPO","E09"],["引文","E05"],["未知意图","E07"],["2106.09685","E08"],["DPO","E11"]]){
    assert.equal(searchPapers(q)[0]?.id,id);
  }
  assert.equal(searchPapers("xyzzyzz").length,0);
});
test("Unrelated classification or answer columns alone must not imply tickets or math",()=>{
  assert.equal(retrieve({question:"工业零件分类",profile:{fields:[{name:"label"}]},route:"sft"}).scene,undefined);
  assert.equal(retrieve({question:"测试",profile:{fields:[{name:"ground_truth"}]},route:"rl"}).scene,undefined);
  assert.equal(retrieve({question:"xyzzyzz",route:"harness"}).items.length,0);
});
test("Automatic routes match the selected vertical examples",()=>{
  for(const [question,id] of [["电商退货查询订单","shop"],["客服工单分类","tickets"],["知识库检索","docs"],["数学推理自动判分","math"],["客服偏好优化","preference"],["代码修复","code"]]){
    const {route}=chooseRoute("auto",question);
    assert.equal(retrieve({question,route}).scene?.id,id);
  }
});

