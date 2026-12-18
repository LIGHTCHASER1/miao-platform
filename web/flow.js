import {basisLabel} from "./harness.js";
const node=(tag,txt="",cls="")=>{const n=document.createElement(tag);n.textContent=txt;n.className=cls;return n;};
const button=(title,fn,cls="")=>{const b=node("button",title,cls);b.onclick=fn;return b;};
const types={decision:"条件判断",fork:"并行启动",join:"等待汇合",end:"终态"};
const short=(s,n=16)=>s.length>n?s.slice(0,n-1)+"…":s;
const svg=(tag,attrs)=>{const n=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
function measure(v){
 const n=v.name.length;
 if(v.type==="decision")return [Math.min(256,Math.max(172,114+n*11)),n>9?96:76];
 if(v.type==="end")return [Math.min(230,Math.max(130,64+n*13)),n>12?62:48];
 if(v.type)return [Math.min(218,Math.max(142,64+n*12)),n>10?68:50];
 return [Math.min(260,Math.max(145,78+n*12)),n>12?88:66];
}
export function flowView({graph,host,map,space,board,select,labels,active}){
 const lanes=graph.workflow.lanes,all=new Map();
 for(const s of graph.steps)for(const p of s.parts||[])all.set(p.key,{...p,parent:s.name});
 for(const l of lanes)for(const c of l.controls)all.set(c.id,{...c,key:c.id});
 const bar=node("div","","flowBar"),picker=node("select"),hint=node("div","","flowHint"),simulation=node("div","","sim");
 const membership=k=>lanes.findIndex(l=>l.edges.some(e=>e.from===k||e.to===k));
 let lane,scale=1,width,height,index=-1,current,visited,remaining,used,arrivals,log,view="auto";
 const canvas=space.closest(".canvas");
 picker.setAttribute("aria-label","切换业务流程");
 lanes.forEach((l,i)=>picker.add(new Option(l.name,i)));
 const center=k=>{
   const b=map.querySelector('[data-flow="'+k+'"]');if(!b)return;
   if(space.scrollWidth>space.clientWidth)
     space.scrollLeft=(b.offsetLeft+b.offsetWidth/2)*scale-space.clientWidth/2;
   if(!simulation.hidden||innerWidth>=1120){
     const r=b.getBoundingClientRect(),top=simulation.hidden?8:host.offsetHeight+8;
     if(r.top<top||r.bottom>innerHeight-8)b.scrollIntoView({block:"nearest",inline:"nearest"});
   }
 };
 function zoom(f,fit=false,align=fit){
   view=fit?"fit":f!=null?"manual":"auto";
   const x=(space.scrollLeft+space.clientWidth/2)/scale;
   const across=(space.clientWidth-1)/width;
   // The canvas follows its content. Use the viewport, not the previous canvas height, for fitting.
   const chrome=canvas.offsetHeight-space.offsetHeight;
   const oneScreen=Math.min(1,across,Math.max(150,innerHeight-chrome-16)/height);
   // Prefer showing all nodes. The footer may sit just below the fold on a small screen.
   const topTools=space.getBoundingClientRect().top-canvas.getBoundingClientRect().top;
   const auto=Math.min(1,Math.max(.74,across),Math.max(.77,(innerHeight-topTools-12)/height));
   scale=Math.min(1.65,Math.max(.08,fit?oneScreen:f??auto));
   map.style.transform="scale("+scale+")";board.style.width=Math.ceil(width*scale)+"px";board.style.height=Math.ceil(height*scale)+"px";
   space.scrollLeft=f!=null?x*scale-space.clientWidth/2:(width*scale-space.clientWidth)/2;
   if(align)canvas.scrollIntoView({block:"start",inline:"nearest"});
 }
 function update(key,move=true){
   if(key&&membership(key)>=0&&index!==membership(key))render(membership(key));
   for(const b of map.querySelectorAll("button")){
     b.setAttribute("aria-pressed",String(b.dataset.flow===key));b.classList.toggle("passed",!!visited?.has(b.dataset.flow));
   }
   for(const p of map.querySelectorAll("path[data-edge]")){
     const e=lane.edges[+p.dataset.edge];p.classList.toggle("lit",e.from===key||e.to===key||!!used?.has(e));
   }
   if(move&&key)center(key);
 }
 function choices(k){return lane.edges.filter(e=>e.from===k);}
 function links(k){
   if(membership(k)<0)return null;
   const path=lanes[membership(k)],group=node("div","","nextLinks");
   const items=path.edges.filter(e=>e.from===k);
   group.append(node("b",items.length?"后续路径":"流程结束"));
   for(const e of items){
     const b=button((e.retries?"↶ ":"")+(e.when||"继续")+(e.retries?" · 最多 "+e.retries+" 次":"")+" → "+all.get(e.to).name,()=>select(e.to));group.append(b);
   }
   return group;
 }
 function route(e){
   used.add(e);if(e.retries)remaining.set(e,(remaining.get(e)??e.retries)-1);
   log.push(e.when||"继续");
   // The highlighted history spans attempts. A join consumes only this attempt's arrivals.
   if(all.get(e.to).type==="join"){
     arrivals.add(e);
     const incoming=lane.edges.filter(x=>x.to===e.to&&!x.retries);
     if(!incoming.every(x=>arrivals.has(x)))return;
     for(const x of incoming)arrivals.delete(x);
   }
   current.push(e.to);
 }
 function advance(){
   let k;
   while(current.length){
     k=current.shift();const v=all.get(k);
     visited.add(k);log.push(v.name);
     if(v.type==="decision")break;
     if(v.type==="end"){if(!current.length)break;continue;}
     for(const e of choices(k))route(e);
   }
   const v=all.get(k);simulation.replaceChildren();
   const status=node("div","","simStatus");status.append(node("b",v.name),button("退出推演",reset));
   simulation.append(status,node("div",v.rule||"请检查上游依赖","simRule"));
   for(const e of choices(k)){
     const n=remaining.get(e)??e.retries;
     const b=button(e.when+(e.retries?" · 剩余 "+n+" 次":""),()=>{route(e);advance();});
     const loops=choices(k).filter(x=>x.retries);
     if(e.retries&&!n||!e.retries&&loops.length&&/耗尽|超限/.test(e.when)&&!/失败或|冲突或/.test(e.when)&&loops.some(x=>(remaining.get(x)??x.retries)>0))b.disabled=true;
     simulation.append(b);
   }
   const d=node("details");d.append(node("summary","查看本次路径 · 仅模拟"),node("p",log.join(" → ")));simulation.append(d);
   update(k);
 }
 function reset(){
   simulation.replaceChildren();simulation.hidden=true;visited=used=null;start.hidden=false;update("",false);
 }
 const start=button("推演路径",()=>{
    current=[lane.start];visited=new Set();used=new Set();arrivals=new Set();remaining=new Map();log=[];simulation.hidden=false;start.hidden=true;advance();
 });
 const modules=node("select");modules.add(new Option("按模块查找",""));modules.setAttribute("aria-label","按模块查找");
 for(const s of graph.steps)modules.add(new Option(s.name+" · "+s.parts.length,s.key));
 modules.onchange=()=>{if(modules.value)select(modules.value);modules.value="";};
 bar.append(picker,modules,start);host.append(bar,hint,simulation);host.hidden=false;
 function render(i){
   index=i;lane=lanes[i];picker.value=String(i);
   hint.textContent=lane.trigger;
   map.replaceChildren();map.classList.add("workflow");
   const layout=new dagre.graphlib.Graph({multigraph:true}).setGraph({rankdir:"TB",ranksep:24,nodesep:18,marginx:16,marginy:15,edgesep:12});
   const keys=[...new Set(lane.edges.flatMap(e=>[e.from,e.to]))];
   for(const key of keys){
     const [w,h]=measure(all.get(key));layout.setNode(key,{width:w,height:h});
   }
   lane.edges.forEach((e,j)=>{
     if(!e.retries)layout.setEdge(e.from,e.to,{labelpos:"c",width:e.when?Math.min(168,16+short(e.when,12).length*12):0,height:e.when?22:0},String(j));
   });
   dagre.layout(layout);
   const loops=lane.edges.filter(e=>e.retries);
   const offset=loops.length?Math.max(48,28+loops.length*24):0;
   width=layout.graph().width+offset;height=layout.graph().height;
   map.style.width=width+"px";map.style.height=height+"px";
   const lines=svg("svg",{width,height,viewBox:"0 0 "+width+" "+height}),defs=svg("defs",{});
   for(const [id,fill] of [["fw","#7f8baa"],["retry","#d67b29"]]){
     const m=svg("marker",{id,viewBox:"0 0 10 10",refX:9,refY:5,markerWidth:6,markerHeight:6,orient:"auto"});
     m.append(svg("path",{d:"M0 0L10 5L0 10Z",fill,stroke:"none"}));defs.append(m);
   }
   lines.append(defs);map.append(lines);
   lane.edges.forEach((e,j)=>{
     let d,x,y;
     if(e.retries){
       const a=layout.node(e.from),b=layout.node(e.to),left=offset-25-loops.indexOf(e)*24;
       const top=b.y-b.height/2;
       d="M"+(offset+a.x-a.width/2)+" "+a.y+" H"+left+" V"+(top-12)+" H"+(offset+b.x-28)+" V"+top;
       x=left;y=(a.y+b.y)/2;
     }else{
       const edge=layout.edge(e.from,e.to,String(j));
       d=edge.points.map((p,k)=>{
         const key=k===0?e.from:k===edge.points.length-1?e.to:null;
         if(key&&all.get(key).type==="decision"){
           const r=layout.node(key),dx=p.x-r.x,dy=p.y-r.y;
           const norm=2*(Math.abs(dx)/r.width+Math.abs(dy)/r.height)||1;
           p={x:r.x+dx/norm,y:r.y+dy/norm};
         }
         return (k?"L":"M")+(offset+p.x)+" "+p.y;
       }).join(" ");
       x=offset+edge.x;y=edge.y;
     }
     const p=svg("path",{d,"marker-end":e.retries?"url(#retry)":"url(#fw)","data-edge":j,class:e.retries?"loop":"forward"});lines.append(p);
     if(e.when){
       const caption=node("span",short(e.when,e.retries?8:12)+(e.retries?" ↶ ≤"+e.retries:""),"edgeLabel"+(e.retries?" backEdge":""));
       caption.style.left=x+"px";caption.style.top=y+"px";caption.title=e.when;map.append(caption);
     }
   });
   for(const k of keys){
     const r=layout.node(k),v=all.get(k),t=v.type||"action";
     const b=button("",()=>select(k),"flowNode "+t+(v.phase==="later"?" future":""));
     b.dataset.flow=k;b.dataset.method=v.method||"";
     const small=v.type?types[t]:labels[v.method]+" · "+v.key;
     b.append(node("small",small),node("b",short(v.name,v.type?14:24)));
     if(!v.type)b.append(node("span",(v.phase==="later"?"候选 · ":"")+basisLabel(v)+(v.refs.length?" · "+v.refs.length+" 篇":"")));
     b.title=v.name+" · "+(v.rule||v.action);
     Object.assign(b.style,{left:(offset+r.x-r.width/2)+"px",top:(r.y-r.height/2)+"px",width:r.width+"px",height:r.height+"px"});
     map.append(b);
   }
   reset();zoom();
 }
 picker.onchange=()=>{render(+picker.value);select("",false);};
 render(Math.max(0,membership(active)));
 let previousWidth=space.clientWidth,previousHeight=innerHeight;
 const resize=()=>{
   if(previousWidth===space.clientWidth&&previousHeight===innerHeight)return;
   previousWidth=space.clientWidth;previousHeight=innerHeight;
   if(view!=="manual")zoom(null,view==="fit",false);
 };
 new ResizeObserver(resize).observe(space);
 window.addEventListener("resize",resize);
 return {zoom,update,links,controls:new Map([...all].filter(([,v])=>v.type)),get scale(){return scale;}};
}
