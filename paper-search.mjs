// Only fixed, public method phrases may leave the server for literature search.
export const topics={
  "表格分类":"tree based models deep learning tabular data benchmark",
  "不平衡分类":"precision recall imbalanced classification evaluation",
  "概率校准":"probability calibration classification reliability",
  "学习排序":"learning to rank gradient boosting",
  "有限预算决策":"resource constrained decision making predictive process monitoring",
  "事件日志预测":"predictive business process monitoring event log evaluation",
  "跨时间验证":"temporal validation data leakage machine learning",
  "干预与因果":"uplift modeling treatment effect estimation targeting",
  "拒识与复核":"selective classification risk coverage",
  "主动学习":"active learning uncertainty sampling labeling",
  "异常检测":"anomaly detection industrial time series evaluation",
  "预测时序":"time series forecasting rolling origin evaluation",
  "检索增强":"retrieval augmented generation evaluation faithfulness",
  "检索重排":"neural passage retrieval reranking evaluation",
  "工具调用":"language model tool use agents benchmark",
  "长上下文":"long context language model retrieval lost in the middle",
  "大模型评测":"large language model evaluation judge bias",
  "数学验证器":"training verifiers math word problems",
  "强化学习":"reinforcement learning verifiable rewards language models reasoning",
  "奖励投机":"reward hacking reinforcement learning language models",
  "偏好优化":"direct preference optimization language models",
  "指令微调":"supervised instruction tuning language models data quality",
  "参数高效微调":"low rank adaptation language models",
  "模型蒸馏":"knowledge distillation large language models",
  "模型量化":"post training quantization large language models inference",
  "推理调度":"LLM serving scheduling batching paged attention",
  "推测解码":"speculative decoding language model inference",
  "代码智能体":"software engineering agents issue resolution benchmark",
  "意图分类":"intent classification out of scope detection",
  "文档抽取":"document understanding information extraction layout",
  "视觉质检":"industrial surface defect detection classification",
  "推荐系统":"recommender systems offline evaluation ranking bias"
};
export function fromWork(w){
  const id=w.id?.match(/^https:\/\/openalex\.org\/(W\d+)$/)?.[1];
  if(!id||!w.title||!w.abstract_inverted_index||w.is_retracted)return null;
  const words=[];
  for(const [word,indices] of Object.entries(w.abstract_inverted_index)){
    for(const i of indices)if(Number.isInteger(i)&&i>=0&&i<350)words[i]=word;
  }
  const abstract=words.join(" ").trim().slice(0,1400);
  if(abstract.length<90)return null;
  const doi=/^https:\/\/doi\.org\/10\.\d{4,9}\/[^\s]+$/i.test(w.doi||"")?w.doi:null;
  return {id,title:w.title.slice(0,240),year:w.publication_year,doi,abstract};
}
export async function findWorks(topic,signal){
  if(!Object.hasOwn(topics,topic))throw Error("请选择公开方法词");
  const u=new URL("https://api.openalex.org/works");
  u.search=new URLSearchParams({search:topics[topic],filter:"is_retracted:false,has_abstract:true",
    per_page:"6",select:"id,doi,title,publication_year,abstract_inverted_index"});
  const res=await fetch(u,{signal:AbortSignal.any([AbortSignal.timeout(8500),...(signal?[signal]:[])]),redirect:"error"});
  if(!res.ok)throw Error("检索请求失败");
  const data=await res.json();
  return data.results.map(fromWork).filter(Boolean).slice(0,3);
}
