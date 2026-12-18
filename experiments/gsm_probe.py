"""Run on A100 with the existing Pi Studio inference service. No weights are fetched."""
import ast,json,os,random,re
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request,build_opener,ProxyHandler
from fractions import Fraction
from operator import add,sub,mul,truediv
base=Path("runtime/public")
rows=[json.loads(x) for x in (base/"test.jsonl").read_text().splitlines()]
assert len(rows)==1319
indices=sorted(random.Random(20261215).sample(range(len(rows)),64))
prompts=["Give just the final numeric answer, without units, explanation or commas.",
         "Represent the solution by one arithmetic expression. Use only numbers, parentheses and + - * / . No units, words, equals sign or final answer. Example format: (5+3)*2"]
model="Qwen2.5-VL-3B-Instruct"
def call(q,mode):
    body={"model":model,"temperature":0,"max_tokens":96,"messages":[{"role":"system","content":prompts[mode]},{"role":"user","content":q}]}
    req=Request("http://127.0.0.1:18768/v1/chat/completions",data=json.dumps(body).encode(),
        headers={"Content-Type":"application/json","Authorization":"Bearer "+os.environ["VLLM_API_KEY"]})
    with build_opener(ProxyHandler({})).open(req,timeout=100) as reply:
        return json.load(reply)["choices"][0]["message"]["content"].strip()
ops={ast.Add:add,ast.Sub:sub,ast.Mult:mul,ast.Div:truediv}
def calc(n):
    if isinstance(n,ast.Constant) and type(n.value) in (int,float):return Fraction(str(n.value))
    if isinstance(n,ast.UnaryOp) and isinstance(n.op,ast.USub):return -calc(n.operand)
    if isinstance(n,ast.BinOp) and type(n.op) in ops:return ops[type(n.op)](calc(n.left),calc(n.right))
    raise ValueError
def solve(i):
    q=rows[i]["question"]
    direct,expr=call(q,0),call(q,1)
    truth=Fraction(rows[i]["answer"].split("####")[-1].strip().replace(",",""))
    try:
        if not re.fullmatch(r"[0-9\s.+*/()-]{1,220}",expr) or not re.search(r"\d\s*[*/+-]|[)]\s*[*/+-]",expr):raise ValueError
        value=calc(ast.parse(expr,mode="eval").body)
    except (SyntaxError,ValueError,ArithmeticError,OverflowError):value=None
    num=direct.replace(",","")
    ok=bool(re.fullmatch(r"[-+]?\d+(?:\.\d+)?",num)) and Fraction(num)==truth
    return dict(row=i+1,question=q,truth=str(truth),direct=direct,direct_ok=ok,expression=expr,calculated=None if value is None else str(value),tool_ok=value==truth)
with ThreadPoolExecutor(2) as pool:
    results=list(pool.map(solve,indices))
(base/"gsm_run.json").write_text(json.dumps(dict(rows=results,prompts=prompts,model=model,seed=20261215,temperature=0,max_tokens=96),ensure_ascii=False))
print("scored",len(results),"direct",sum(t["direct_ok"] for t in results),"tool",sum(t["tool_ok"] for t in results),"invalid",sum(t["calculated"] is None for t in results))
