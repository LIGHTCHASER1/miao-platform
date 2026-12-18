import test from "node:test";
import assert from "node:assert/strict";
import {lab,example,evidenceFor,caseIntro,casePrompt} from "./cases.mjs";

test("Every question uses traceable data and an explicit test design",()=>{
  assert.equal(Object.keys(lab.sources).length,5);
  assert.equal(lab.cases.length,10);
  assert.equal(new Set(lab.cases.map(c=>c.id)).size,10);
  for(const [k,s] of Object.entries(lab.sources)){
    assert.equal(lab.cases.filter(c=>c.source===k).length,2);
    assert.ok(s.size>0 && s.license && s.method && s.limit && s.author);
    for(const url of [s.url,s.licenseURL])assert.equal(new URL(url).protocol,"https:");
    for(const hash of Object.values(s.files))assert.match(hash,/^[a-f0-9]{64}$/);
  }
  assert.equal(example("missing"),undefined);
  for(const c of lab.cases){
    assert.ok(c.finding && c.alternative && c.idea && c.question && c.control && c.reject);
    assert.ok(caseIntro(c).includes("/cases?id="+c.id));
    assert.ok(casePrompt(c).includes(c.control));
    assert.deepEqual(evidenceFor(c).items.map(i=>i.p.id),c.refs);
    assert.ok(c.flagged>0 && c.flagged<c.n);
    for(const [name,n,d] of c.stats)assert.ok(name && n>=0 && n<=d && d>0);
    assert.equal(c.samples.length,12);
    assert.equal(c.samples.filter(s=>s.flag).length,8);
    assert.equal(new Set(c.samples.map(s=>s.row)).size,12);
    for(const s of c.samples){
      assert.ok(s.row>0 && s.row<=lab.sources[c.source].size);
      const fail={bank:s.word!==s.truth,steel:s.prediction!==s.truth,gsm:!s.tool_ok,
        bike:c.id==="peak"?s.truth-s.estimate>=100:s.estimate-s.truth>=100,
        shop:c.id==="visitor"?!s.selected:!s.bought};
      assert.equal(s.flag,fail[c.source]);
    }
  }
});
test("Pinned records survive handoff without changing the shared catalog",()=>{
  const a=example("transfer"),row=a.samples[8].row,c=example(a.id,row);
  assert.ok(caseIntro(c).includes("id=transfer&row="+row));
  assert.ok(casePrompt(c).includes('"row":'+row));
  assert.equal(a.selected,undefined);
  assert.equal(example("transfer",-1).selected,undefined);
});
test("Conditional denominator excludes invalid expressions",()=>{
  const a=example("solver"),b=example("verify");
  assert.equal(a.n,64);assert.equal(b.n,58);assert.equal(b.flagged,23);
  assert.equal(b.n-b.flagged,a.n-a.flagged);
  assert.ok(b.samples.every(s=>s.calculated!==null));
  assert.ok(b.extra.license.includes("Copyright"));
});
