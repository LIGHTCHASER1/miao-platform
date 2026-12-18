import {nodeContext} from "./harness.js";

const drafts=new Map(),pending=new Map();
const el=(tag,txt="",cls="")=>{const n=document.createElement(tag);n.className=cls;n.textContent=txt;return n;};
function button(label,fn,cls=""){
 const b=el("button",label,cls);b.type="button";b.onclick=fn;return b;
}
export function discussion({graph,key,solution,topic,back,goal}){
 const ctx=nodeContext(graph,key),name=ctx.target.name;
 const id=JSON.stringify([topic,key,name]);
 const payload={solution:topic,revision:graph.revision,key,...(!solution&&topic!=="demo:hybrid"?{sample:ctx}:{})};
 const wrap=el("section","","nodeTalk"),box=el("div"),log=el("div","","messages"),input=el("textarea");
 const mode=el("span","","talkStatus"),footer=el("div","","talkFoot"),tips=el("div","","quick");
 const local=solution&&/^S\d+(?:\.\d+)?$/.test(key)&&!ctx.target.type;
 const scope=el("select");scope.setAttribute("aria-label","修改范围");
 scope.add(new Option(key.includes(".")?"只改此步骤":"只改此模块","local"));
 scope.add(new Option("连同上下游","flow"));
 const draft=button("带回对话修改 ↗",transfer,"talkTransfer");
 const send=button("发送",ask,"talkSend");
 const toggle=button("讨论此处",()=>show(box.hidden),"talkToggle");
 box.hidden=true;
 toggle.setAttribute("aria-expanded","false");
 const header=el("div","","talkHead");
 header.append(toggle,el("span","仅讨论，方案保持不变"));
 wrap.append(header,box);
 input.rows=2;input.maxLength=1500;input.placeholder="就「"+name+"」提问或提出改法…";
 input.setAttribute("aria-label","讨论"+name);
 input.value=drafts.get(id)||"";input.oninput=()=>drafts.set(id,input.value);
 input.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();ask();}};
 log.setAttribute("role","log");mode.setAttribute("role","status");
 const suggestions= ctx.target.type?[["判断依据","这里的规则为什么这样定？哪些是硬约束，哪些是假设？"],["测试边界","用一条具体反例推演这个节点及后续路径，哪里需要调整？"]]:
 [["为什么这样做","为什么这样设计？区分已有依据和工程推断，有更简单的做法吗？"],["举个反例","给一个能推翻这一步建议的具体反例，并说明怎么改和怎样验收。"]];
 for(const [t,p] of suggestions)tips.append(button(t,()=>{input.value=p;input.oninput();input.focus();}));
 scope.hidden=true;if(local)footer.append(scope);footer.append(draft,mode,send);box.append(log,tips,input,footer);
 let history=[],loaded=false,busy=false;
 draft.hidden=true;
 function status(msg,wait){
   busy=wait;send.disabled=wait;input.disabled=wait;draft.disabled=wait;
   mode.textContent=msg;
 }
 function render(){
   log.replaceChildren();
   for(const t of history)log.append(el("div",t.question,"talkUser"),el("div",t.answer,"talkReply"));
   scope.hidden=draft.hidden=!history.length;
   log.scrollTop=log.scrollHeight;
 }
 async function request(question){
   const res=await fetch("/api/discuss",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...payload,question})});
   const data=await res.json();
   if(!res.ok)throw Error(data.error||"讨论暂时不可用");
   return data;
 }
 async function show(on){
   box.hidden=!on;toggle.textContent=on?"收起讨论":"讨论此处";toggle.setAttribute("aria-expanded",String(on));
   if(!on||busy)return;
   if(!loaded){
     status("读取讨论…",true);draft.hidden=true;
     try{
       if(pending.has(id))await pending.get(id).catch(()=>{});
       history=(await request()).history;loaded=true;render();status("",false);
     }catch(e){status(e.message,false);}
   }
   if(!box.hidden)input.focus({preventScroll:true});
 }
 async function ask(){
   const q=input.value.trim();if(!q||busy)return;
   if(!loaded){await show(true);if(!loaded)return;}
   status("DeepSeek 正在回答…",true);
   const task=request(q);pending.set(id,task);
   try{
     const {answer}=await task;
     history.push({question:q,answer});input.value="";drafts.delete(id);render();status("",false);
   }catch(e){status(e.message,false);}
   finally{pending.delete(id);if(wrap.isConnected&&!box.hidden)input.focus({preventScroll:true});}
 }
 function transfer(){
   const address=new URL(back,location.href);
   const scoped=local&&scope.value==="local";
   if(scoped){address.searchParams.set("step",key);address.searchParams.set("name",name);}
   const target=scoped?(key.includes(".")?"只修订这个子步骤，保留其他步骤和连线。":"只更新此模块，保留其他模块。"):"更新方案中相关的流程和条件，检查每个所需字段何时可用，再编排上下游，保留其他部分。";
   const last=history.at(-1);
   const prompt=["请根据以下节点讨论完善方案。"+target,
     "位置 "+name+"（"+key+"）"+(ctx.trigger?" · "+ctx.trigger:""),
     "讨论上下文 "+history.slice(-3).map(h=>h.question).join(" / ").slice(-480),
     "待核实的建议 "+last.answer.slice(0,850)].join("\n");
   const token=crypto.randomUUID();
   try{
     sessionStorage.setItem("pi-note-"+token,JSON.stringify({solution,goal:goal.slice(0,410),prompt}));
     address.searchParams.set("draftNode",token);location.assign(address);
   }catch{status("无法生成草稿，请允许会话存储。",false);}
 }
 return wrap;
}
