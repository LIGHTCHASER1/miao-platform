"""Offline pilot. Run on the A100 from the project root while vLLM is online."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from json import dumps, load
import os
import sys
import re
from urllib.request import Request, build_opener, ProxyHandler

MODEL = "Qwen2.5-VL-3B-Instruct"
SYSTEM = "独立解答算术应用题。只返回最终整数，不输出单位、推导或解释。"
FORMULA = "--formula" in sys.argv
if FORMULA:
    SYSTEM = "独立解答算术应用题。先列算式，再写最终整数。输出格式为一个算式、等号、结果，例如 2*6-3=9。只用阿拉伯数字和 * - =，不输出其他内容。"
CASES = [(3,12,9), (7,18,23), (13,27,49), (17,34,59),
         (23,46,173), (38,57,286), (49,73,396), (61,84,321),
         (72,95,618), (85,107,728), (93,126,817), (127,143,1236)]
def predict(item):
    kind, problem, expected = item
    body = {"model":MODEL,"temperature":0,"max_tokens":32,
            "messages":[{"role":"system","content":SYSTEM},{"role":"user","content":problem}]}
    req = Request("http://127.0.0.1:18768/v1/chat/completions",
                  data=dumps(body).encode(),
                  headers={"Content-Type":"application/json","Authorization":"Bearer "+os.environ["VLLM_API_KEY"]})
    with build_opener(ProxyHandler({})).open(req,timeout=90) as response:
        pred=load(response)["choices"][0]["message"]["content"].strip()
    if FORMULA:
        match=re.fullmatch(r"(\d+)\s*\*\s*(\d+)\s*-\s*(\d+)\s*=\s*(-?\d+)",pred)
        calculated=None
        if match:
            a,b,c,y=map(int,match.groups())
            calculated=a*b-c
        return dict(kind=kind,question=problem,truth=expected,output=pred,valid=bool(match),
                    correct=bool(match) and y==expected,calculated=calculated,
                    tool_correct=calculated==expected)
    valid=bool(re.fullmatch(r"[+-]?\d+",pred))
    return dict(kind=kind,question=problem,truth=expected,output=pred,valid=valid,
                correct=valid and int(pred)==expected)
def group(a,b,c):
    base=f"有{a}箱苹果，每箱{b}个，卖掉{c}个，还剩几个苹果？"
    paraphrase=f"每箱装有{b}个苹果，商店原有{a}箱。售出{c}个苹果后，店里还有多少个苹果？"
    changed=f"有{a}箱苹果，每箱{b}个，卖掉{c+1}个，还剩几个苹果？"
    y=a*b-c
    return [("original",base,y),("paraphrase",paraphrase,y),("changed",changed,y-1)]
with ThreadPoolExecutor(max_workers=2) as pool:
    rows=list(pool.map(predict,[r for case in CASES for r in group(*case)]))
groups=[rows[i:i+3] for i in range(0,len(rows),3)]
result=dict(model=MODEL,created=datetime.now(timezone.utc).isoformat(),system=SYSTEM,
            temperature=0,max_tokens=32,groups=groups)
print(dumps(result,ensure_ascii=False,indent=2))
