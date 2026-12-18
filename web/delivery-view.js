import {roles,scopeOf,derivedDelivery} from "./delivery.js";

const html=(tag,t="",cls="")=>{const e=document.createElement(tag);e.className=cls;e.textContent=t;return e;};
const svg=(tag,a={},value="")=>{
 const e=document.createElementNS("http://www.w3.org/2000/svg",tag);
 for(const [k,v] of Object.entries(a))e.setAttribute(k,v);
 if(value)e.textContent=value;
 return e;
};
const short=(s,n)=>s.length>n?s.slice(0,n-1)+"…":s;
const tones={model:"#6747cb",guard:"#ab6319",store:"#087e79",tool:"#2665ae",sft:"#087967",rl:"#087967",eval:"#157369",release:"#087967",data:"#087967"};
const glyphs={
 entry:"M3 12h14m-5-5 5 5-5 5M15 3h6v18h-6",
 core:"M4 4h6v6H4zM14 14h6v6h-6zM10 7h7v7M7 10v7h7",
 result:"M4 5h16v12h-9l-5 4v-4H4zM8 10h8M8 13h5",
 model:"M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3",
 tool:"M8 6l-6 6 6 6M16 6l6 6-6 6M14 4l-4 16",
 store:"M4 6C4 1 20 1 20 6S4 11 4 6v12c0 5 16 5 16 0V6M4 12c0 5 16 5 16 0",
 guard:"M12 2l8 3v7q0 6-8 10-8-4-8-10V5zM8 12l3 3 5-6",
 sft:"M3 19h18M6 15l5-6 4 3 6-8M16 4h5v5",
 eval:"M4 4h16v16H4zM8 12l3 3 5-6",
 release:"M3 14v6h18v-6M12 16V3M6 9l6-6 6 6"
};
function diagram(g,d,open){
 const {agent,training}=scopeOf(g);
 const services=d.nodes.filter(n=>["model","guard","tool","store"].includes(n.role));
 const order=["data",...training,"eval","release"];
 const byRole=r=>d.nodes.find(n=>n.role===r),offline=order.map(byRole).filter(Boolean);
 const count=Math.ceil(services.length/4),floor=150+count*133,offTop=floor+12;
 const parallel=d.trainingMode==="parallel"&&training.length===2,extra=parallel?100:0;
 const W=912,H=offline.length?offTop+166+extra:floor+12;
 const s=svg("svg",{viewBox:"0 0 "+W+" "+H,width:W,height:H,xmlns:"http://www.w3.org/2000/svg",role:"group","aria-label":g.title+" · 预期交付架构","font-family":"Segoe UI, Microsoft YaHei, sans-serif"});
 const defs=svg("defs"),lines=svg("g"),cards=svg("g");
 const path=(d,stroke,arrow=true,dash=false)=>lines.append(svg("path",{d,stroke,fill:"none","stroke-linejoin":"round","stroke-width":1.8,...(arrow?{"marker-end":"url(#"+(dash?"publishTip":"callTip")+")"}:{}),...(dash?{"stroke-dasharray":"6 4"}:{})}));
 const text=(x,y,label,size,color,bold=false)=>svg("text",{x,y,"font-size":size,fill:color,"font-weight":bold?650:400},label);
 for(const [id,fill] of [["callTip","#8796b8"],["publishTip","#158b78"]]){
  const m=svg("marker",{id,markerWidth:6,markerHeight:6,refX:5,refY:3,orient:"auto"});m.append(svg("path",{d:"M0 0L6 3L0 6Z",fill}));defs.append(m);
 }
 s.append(defs,svg("rect",{width:W,height:H,fill:"white"}),svg("rect",{x:4,y:4,width:904,height:floor-4,rx:15,fill:"#f4f5fe"}));
 const online=agent?"在线服务  /  Agent Harness":training.length?"推理服务":"业务应用";
 s.append(text(24,31,online,16,"#4e42b0",true),text(667,31,"实线 · 组件依赖与数据传递",13,"#606d8b"));
 if(offline.length){
   s.append(svg("rect",{x:4,y:offTop,width:904,height:154+extra,rx:15,fill:"#edf9f5"}),text(24,offTop+28,training.length?"后训练产线  /  "+training.map(m=>m.toUpperCase()).join(" + "):"离线准备与验收",16,"#126b5c",true));
   if(byRole("release"))s.append(text(600,offTop+28,"虚线 · 验收后发布，失败保留原版本",13,"#196f61"));
 }
 s.append(lines,cards);
 function card(n,x,y,w,role=roles[n.role]){
  const dark=n.role==="core",accent=dark?"#fff":tones[n.role]||"#525e84";
  const c=svg("g",{role:"button",tabindex:0,"aria-label":role+" · "+n.name});
  c.append(svg("title",{},n.name+" · "+n.summary),svg("rect",{x,y,width:w,height:86,rx:12,fill:dark?"#5845bb":"#fff",stroke:dark?"#493aa4":"#d6ddeb"}));
  c.append(svg("path",{d:glyphs[n.role]||glyphs[n.role==="data"?"store":"sft"],transform:"translate("+(x+12)+" "+(y+8)+") scale(.72)",stroke:accent,fill:"none","stroke-width":1.9,"stroke-linejoin":"round","stroke-linecap":"round"}));
  c.append(text(x+35,y+22,role,13,accent,true),text(x+14,y+46,short(n.name,Math.floor((w-25)/17)),17,dark?"#fff":"#222d49",true),
    text(x+14,y+69,short(n.summary,Math.floor((w-23)/13)),13,dark?"#ebeaff":"#56627c"));
  c.onclick=()=>open(n,role);c.onkeydown=e=>{if(["Enter"," "].includes(e.key)){e.preventDefault();open(n,role);}};
  cards.append(c);
 }
 const blue="#8796b8",green="#158b78";
 card(byRole("entry"),24,47,216);card(byRole("core"),304,47,270,agent?"Agent 编排":"处理核心");card(byRole("result"),638,47,216);
 path("M240 90H302",blue);path("M574 90H636",blue);
 const target=services.find(n=>n.name===d.publishTo);
 let endpoint={x:574,y:58,side:true};
 const ordered=services.filter(n=>n!==target);if(target)ordered.push(target);
 for(let i=0;i<count;i++){
   const group=ordered.slice(i*4,i*4+4),w=Math.min(268,(830-16*(group.length-1))/group.length);
   const y=181+i*133,center=439;
   if(i===0)path("M439 133V"+(y-23),blue,false);
   else path("M439 158H14V"+(y-23)+"H439",blue,false);
   group.forEach((n,j)=>{
     const mid=center+(j-(group.length-1)/2)*(w+16);
     card(n,mid-w/2,y,w);
     path("M439 "+(y-23)+"H"+mid+"V"+(y-2),blue);
     if(n===target)endpoint={x:mid,y:y+86};
   });
 }
 if(offline.length){
   const cols=offline.length-(parallel?1:0);
   const w=Math.min(278,(830-30*(cols-1))/cols);
   const start=439-(w*cols+30*(cols-1))/2;
   const baseline=offTop+49+extra/2;
   offline.forEach((n,j)=>{
     const x=start+(j-(parallel&&j>=2?1:0))*(w+30);
     const fork=parallel&&training.includes(n.role);
     const y=baseline+(fork?(n.role==="sft"?-50:50):0);
     card(n,x,y,w,training.includes(n.role)?n.role.toUpperCase()+" · "+roles[n.role]:roles[n.role]);
     if(fork){
       path("M"+(x-30)+" "+(baseline+43)+"h14V"+(y+43)+"H"+(x-2),blue);
       path("M"+(x+w)+" "+(y+43)+"h14V"+(baseline+43)+"h14",blue);
     }else if(j&&!(parallel&&n.role==="eval"))path("M"+(x-30)+" "+(y+43)+"H"+(x-2),blue);
     if(n.role==="release"){
       const end=endpoint.side?"V39H439V45":"V"+(floor-6)+"H"+endpoint.x+"V"+(endpoint.y+2);
       path("M"+(x+w)+" "+(y+43)+"H881"+end,green,true,true);
     }
   });
 }
 return s;
}
export function mountDelivery(g,host,select){
 const d=g.delivery||derivedDelivery(g);
 if(!d)return;
 g.delivery=d;
 const {agent,training}=scopeOf(g);
 const head=html("div","","dlHead"),meta=html("div","","dlMeta");
 head.append(html("h2","交付架构"),html("span","预期方案","dlBadge"));
 const exportBtn=html("button","导出 SVG ↓");
 head.append(exportBtn);
 const detail=document.getElementById("component");
 function open(n,label){
   detail.replaceChildren();
   const close=html("button","×","dlClose");close.setAttribute("aria-label","关闭组件");close.onclick=()=>detail.close();
   detail.append(close,html("div",label+" · 交付架构","kicker"),html("h2",n.name),html("p",n.summary));
   for(const [k,v] of [["输入",n.input],["输出",n.output],["约束与异常处理",n.boundary]])detail.append(html("h3",k),html("p",v));
   detail.append(html("h3","在流程图中查看与讨论"));
   for(const key of n.keys){
     const p=g.steps.flatMap(m=>[m,...(m.parts||[])]).find(p=>p.key===key);
     if(!p)continue;
     const b=html("button",key+"　"+p.name+"  →","dlLink");
     b.onclick=()=>{detail.close();document.getElementById("layout").scrollIntoView({block:"start"});select(key,true);};
     detail.append(b);
   }
   detail.showModal();
 }
 const wrap=html("div","","dlWrap"),image=diagram(g,d,open);
 wrap.append(image);
 exportBtn.onclick=()=>{
   const copy=image.cloneNode(true);
   copy.querySelectorAll("[tabindex]").forEach(n=>{n.removeAttribute("tabindex");n.removeAttribute("role");});
   const blob=new Blob([new XMLSerializer().serializeToString(copy)],{type:"image/svg+xml;charset=utf-8"});
   const a=html("a");a.href=URL.createObjectURL(blob);a.download=g.title+"-交付架构.svg";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
 };
 meta.append(html("span",d.derived?"根据当前步骤归纳的草图":"点击组件查看输入输出及对应步骤"));
 if(!training.length&&agent)meta.append(html("span","本期不含后训练"));
 host.append(head,html("p",d.summary,"dlSummary"),wrap,meta);host.hidden=false;
}
