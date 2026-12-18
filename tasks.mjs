import {designs,pilotNote} from "./synthesis.mjs";
export const stages=["todo","queue","running","blocked","done","archived"];
const fields={title:110,assignee:40,scene:40,route:24,priority:2,due:10,resource:48,description:5000,result:1800,status:12};
function validate(x){
  const data={};
  for(const [k,max] of Object.entries(fields)){
    if(typeof x[k]!=="string"||x[k].length>max)throw Error("请检查输入长度");
    data[k]=x[k].trim();
  }
  if(!data.title || !stages.includes(data.status) || !["P0","P1","P2","P3"].includes(data.priority))throw Error("标题、状态或优先级有误");
  if(data.due && (!/^\d{4}-\d{2}-\d{2}$/.test(data.due)||isNaN(Date.parse(data.due))||new Date(data.due).toISOString().slice(0,10)!==data.due))throw Error("日期有误");
  if(data.status==="running"&&!data.assignee)throw Error("开始前请指定负责人");
  if(["blocked","done"].includes(data.status)&&!data.result)throw Error("请先填写阻塞原因或结果");
  return data;
}
const example=(id,scene,route,priority,topic,idea)=>({id,scene,route,priority,assignee:"",status:"todo",due:"",resource:"待定",title:topic,description:idea.control+"\n"+idea.reject,result:"",log:[]});
function seed(){
  return {rev:1,next:5,tasks:[
    example(2,"数学推理","Harness","P1","增加新题型，测算式选错时的放行率",designs.math),
    example(3,"工单分类","SFT","P2","试标注最小条件翻转的工单对",designs.tickets),
    example(4,"电商售后","Harness","P2","构建并发退款的沙箱回放集",designs.shop),
    {...example(1,"数学推理","评测","P1","比较直接作答、列式与程序重算",designs.math),status:"done",resource:"A100 · GPU 1",assignee:"Pi Studio",description:"同一组样例独立推理。程序重算复用列式输出。原始数据见调研看板的数学推理场景。",result:pilotNote}
  ]};
}
export function taskStore(db){
  db.exec("CREATE TABLE IF NOT EXISTS task_board(id INTEGER PRIMARY KEY,rev INTEGER NOT NULL,payload TEXT NOT NULL)");
  db.prepare("INSERT OR IGNORE INTO task_board VALUES(1,1,?)").run(JSON.stringify(seed()));
  const load=()=>JSON.parse(db.prepare("SELECT payload FROM task_board WHERE id=1").get().payload);
  function save(body){
    const state=load(),rows=state.tasks;
    if(body?.rev!==state.rev)return {error:"看板已更新，请刷新后重试",code:409};
    let i=rows.findIndex(t=>t.id===body.id),old=rows[i];
    if(body.id!=null&&!old)throw Error("任务不存在");
    if(body.move){
      if(!old||old.status!=="queue"||![1,-1].includes(body.move))throw Error("只能调整已排队任务");
      const q=rows.filter(x=>x.status==="queue"),other=q[q.indexOf(old)+body.move];
      if(!other)throw Error("已到队列边界");
      const j=rows.indexOf(other);
      [rows[i],rows[j]]=[other,old];
      old.log=[{at:Date.now(),move:body.move},...old.log].slice(0,20);
    }else{
      const item=validate(body.task||{});
      const log=[{at:Date.now(),status:item.status,assignee:item.assignee,priority:item.priority},...(old?.log||[])].slice(0,20);
      const t={...item,id:old?.id||state.next++,log};
      if(old && old.status===item.status) rows[i]=t;
      else {
        if(old)rows.splice(i,1);
        rows.push(t);
      }
    }
    state.rev++;
    const updated=db.prepare("UPDATE task_board SET payload=?, rev=? WHERE id=1 AND rev=?").run(JSON.stringify(state),state.rev,body.rev);
    if(updated.changes!==1)return {error:"看板已更新，请刷新后重试",code:409};
    return state;
  }
  return {load,save};
}
