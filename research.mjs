import {readFileSync} from "node:fs";
export const catalog = JSON.parse(readFileSync(new URL("./research/catalog.json",import.meta.url),"utf8"));
const {papers,scenes}=catalog;
const norm=t=>String(t).normalize("NFKC").toLowerCase();
function tokenize(t) {
  const chunks=norm(t).match(/[\p{Script=Han}]+|[a-z0-9_.-]+/gu)||[];
  return chunks.flatMap(w=>/^\p{Script=Han}/u.test(w)
    ? Array.from({length:w.length-1},(_,i)=>w.slice(i,i+2)):[w]);
}
function frequencies(doc) {
  const counts=new Map();
  for(const t of doc) counts.set(t,1+(counts.get(t)||0));
  return counts;
}
const index=papers.map(p=>{
  const doc=tokenize([p.name,p.id,p.version,p.author,p.title,p.year,p.claim,p.keywords,p.keywords,p.kind].join(" "));
  return {p,n:doc.length,counts:frequencies(doc)};
});
const dfs=frequencies(index.flatMap(d=>[...d.counts.keys()]));
const avg=index.reduce((n,d)=>n+d.n,0)/index.length;
export function searchPapers(text) {
  const query=norm(text).trim().slice(0,2000);
  const words=[...new Set(tokenize(query))];
  return index.map(({p,n,counts})=>{
    let score=0;
    for(const t of words){
      const f=counts.get(t)||0,df=dfs.get(t)||0;
      if(f) score+=Math.log(1+(index.length-df+0.5)/(df+0.5))*f*2.2/(f+1.2*(0.25+0.75*n/avg));
    }
    if(query && norm([p.id,p.title,p.version,p.name,p.author,p.keywords].join(" ")).includes(query))score+=6;
    return {id:p.id,score};
  }).filter(d=>!query || d.score>0).sort((a,b)=>b.score-a.score);
}
export function retrieve({question,history=[],profile,route,sceneId,ref}) {
  const text=norm([question,history[0]?.question,...(profile?.fields||[]).map(f=>f.name)].join(" "));
  const score=s=>s.keywords.split(" ").reduce((n,w)=>n+(text.includes(w)?w.length:0),0);
  const scene=sceneId?scenes.find(s=>s.id===sceneId):scenes.filter(s=>s.route===route && score(s)>0).sort((a,b)=>score(b)-score(a))[0];
  const ranks=new Map(searchPapers(text).map(x=>[x.id,x.score]));
  if(!scene && route==="sft") ranks.set("E08",Math.max(2,ranks.get("E08")||0));
  const links=scene?scene.edges:scenes.filter(s=>s.route===route).flatMap(s=>s.edges);
  const ids=[...new Set(links.map(l=>l.ref))].filter(id=>scene || ranks.get(id)>=2)
    .sort((a,b)=>Number(b===ref)-Number(a===ref)||(ranks.get(b)||0)-(ranks.get(a)||0)).slice(0,scene?3:2);
  return {scene,items:ids.map(id=>({p:papers.find(p=>p.id===id),edge:scene?.edges.find(e=>e.ref===id)}))};
}
export function contextOf({scene,items}) {
  if(!items.length)return "没有足够匹配的论文。仅提出待验证的猜想，注明依据不足。";
  return ["提炼下列摘要的原理，利用其局限设计新机制。不要照搬算法，不生成引文和论文标题。",
    scene?.question||"只有相关方法，尚无直接行业证据。",
    ...items.map(({p})=>p.name+"｜"+p.claim+" 局限："+p.limit)].join("\n");
}
export function notesOf({scene,items}) {
  if(!items.length)return "本轮未找到足够匹配的文献。方案仅为假设。";
  const lines=["## 文献依据与边界","以上设计由项目提出。下列论文只支持相关原理。"];
  for(const {p,edge} of items) {
    const link="/research?"+(scene?"scene="+scene.id+"&":"")+"ref="+p.id;
    lines.push("- ["+p.name+"](https://arxiv.org/abs/"+p.version+") · [证据 "+p.id+"]("+link+")　"+p.claim+(edge?" 项目观察指标为 "+edge.metric+"。":""));
  }
  return lines.join("\n");
}
