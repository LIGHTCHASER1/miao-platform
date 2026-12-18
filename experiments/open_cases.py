"""Read official data from runtime/public. Write reproducible, de-identified evaluation slices."""
from pathlib import Path
import csv, json, zipfile, io, hashlib, sys
from collections import defaultdict
from statistics import median
import numpy as np
import sklearn
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.svm import LinearSVC
from sklearn.model_selection import train_test_split
P=Path("runtime/public")
OUT=Path("labs")
OUT.mkdir(exist_ok=True)
report={"cases":{},"sources":{},"environment":dict(numpy=np.__version__,sklearn=sklearn.__version__,python=sys.version.split()[0])}
def src(k,n,*files):
    report["sources"][k]={"size":n,"files":{f:hashlib.sha256((P/f).read_bytes()).hexdigest() for f in files}}
def register(k,rows,stats,extra=None):
    # Only show selected records. Results and counts use the full evaluation slice.
    assert rows and all(0<=int(a)<=int(b) and int(b)>0 for l,a,b in stats)
    fail=[r for r in rows if r['flag']]
    ok=[r for r in rows if not r['flag']]
    def diverse(seq,n):
        if len(seq)<=n:return seq
        return [seq[i*(len(seq)-1)//(n-1)] for i in range(n)]
    samples=diverse(fail,8)+diverse(ok,4)
    entry={"n":len(rows),"flagged":len(fail),"stats":[[l,int(a),int(b)] for l,a,b in stats],"samples":samples,"extra":extra}
    report["cases"][k]=entry
    print(k,len(rows),len(fail),entry["stats"],flush=True)
def bank():
    train,test=[list(csv.DictReader((P/f).open(encoding="utf8"))) for f in ["train.csv","test.csv"]]
    assert len(train)==10003 and len(test)==3080
    src("bank",len(train)+len(test),"train.csv","test.csv")
    def run(analyzer,n):
        v=TfidfVectorizer(analyzer=analyzer,ngram_range=n,lowercase=True,sublinear_tf=True)
        x=v.fit_transform(r["text"] for r in train)
        model=LinearSVC(C=1.0,random_state=42,dual=True,max_iter=4000).fit(x,[r["category"] for r in train])
        return model.predict(v.transform(r["text"] for r in test))
    word=run("word",(1,2));char=run("char_wb",(3,5))
    for k,labels in [("transfer",["pending_transfer","failed_transfer","transfer_not_received_by_recipient","transfer_timing"]),
                     ("payment",["pending_card_payment","declined_card_payment","reverted_card_payment?","card_payment_not_recognised"])]:
        rows=[]
        for i,r in enumerate(test):
            y=r["category"]
            if y not in labels:continue
            rows.append(dict(row=i+1,text=r["text"],truth=y,word=str(word[i]),char=str(char[i]),flag=bool(word[i]!=y)))
        assert len(rows)==160
        diff=[r for r in rows if r["word"]!=r["char"]]
        print(k,"disagreed / word wrong when disagreed / both agree but wrong", len(diff),sum(r["flag"] for r in diff),sum(r["flag"] and r["word"]==r["char"] for r in rows))
        register(k,rows,[("词级 SVM 错分",sum(r["flag"] for r in rows),len(rows)),("字符级 SVM 错分",sum(r["char"]!=r["truth"] for r in rows),len(rows)),
                         ("两种判定不一致",sum(r["word"]!=r["char"] for r in rows),len(rows))],dict(labels=labels))
def math():
    g=json.loads((P/"gsm_run.json").read_text())
    rows=g.pop("rows")
    g["license"]=(P/"LICENSE").read_text()
    src("gsm",1319,"test.jsonl","gsm_run.json")
    assert len(rows)==64
    for r in rows:r["flag"]=not r["tool_ok"]
    print("direct vs expression", {(a,b):sum(r["direct_ok"]==a and r["tool_ok"]==b for r in rows) for a in (True,False) for b in (True,False)})
    register("solver",rows,[("直接回答正确",sum(r["direct_ok"] for r in rows),len(rows)),("程序求值正确",sum(r["tool_ok"] for r in rows),len(rows))],g)
    valid=[r for r in rows if r["calculated"] is not None]
    register("verify",valid,[("执行后仍错误",sum(r["flag"] for r in valid),len(valid)),("全部输出中无法求值",len(rows)-len(valid),len(rows))],g)
def bikes():
    f="bike+sharing+dataset.zip"
    with zipfile.ZipFile(P/f) as z:rows=list(csv.DictReader(io.TextIOWrapper(z.open("hour.csv"))))
    src("bike",len(rows),f)
    observed=defaultdict(list)
    for r in rows:
        if r["yr"]=="0":observed[(r["workingday"],r["hr"])].append(int(r["cnt"]))
    for k in ("peak","rain"):
        out=[]
        for i,r in enumerate(rows):
            if r["yr"]!="1":continue
            hour=int(r["hr"]);w=int(r["weathersit"])
            if k=="peak" and (r["workingday"]!="1" or hour not in [7,8,9,16,17,18]):continue
            if k=="rain" and w<3:continue
            y=int(r["cnt"]);pred=median(observed[r["workingday"],r["hr"]])
            flag=y-pred>=100 if k=="peak" else pred-y>=100
            out.append(dict(row=i+1,time=r["dteday"]+f" {hour:02}:00",weather=w,working=int(r["workingday"]),truth=y,estimate=pred,flag=flag))
        groups=[("早高峰",lambda r:int(r["time"][11:13])<12),("晚高峰",lambda r:int(r["time"][11:13])>=12)] if k=="peak" else [("工作日",lambda r:r["working"]),("非工作日",lambda r:not r["working"])]
        register(k,out,[(l,sum(r["flag"] for r in out if fn(r)),sum(bool(fn(r)) for r in out)) for l,fn in groups])
def steel():
    f="steel+plates+faults.zip"
    with zipfile.ZipFile(P/f) as z:
        x=np.loadtxt(z.open("Faults.NNA"));cols=z.read("Faults27x7_var").decode().splitlines()
    assert x.shape==(1941,34) and (x[:,27:].sum(axis=1)==1).all()
    src("steel",len(x),f)
    labels=np.array(cols[27:]);y=labels[x[:,27:].argmax(1)]
    a,b=train_test_split(np.arange(len(x)),test_size=0.3,stratify=y,random_state=42)
    # Remove the four raw location features.
    model=RandomForestClassifier(n_estimators=200,class_weight="balanced",random_state=42,n_jobs=1).fit(x[a,4:27],y[a])
    pred=model.predict(x[b,4:27])
    for k,filtered in [("scratch",["Z_Scratch","K_Scatch"]),("other",["Other_Faults","Bumps"])]:
        rows=[]
        for i,pr in zip(b,pred):
            if y[i] not in filtered:continue
            rows.append(dict(row=int(i)+1,area=int(x[i,4]),thickness=int(x[i,13]),lum_min=int(x[i,8]),truth=str(y[i]),prediction=str(pr),flag=bool(y[i]!=pr)))
        if k=="scratch":
            print("predicted outside scratch",sum(r["prediction"] not in filtered for r in rows))
        else:
            print("Bumps as Other_Faults",sum(r["truth"]=="Bumps" and r["prediction"]=="Other_Faults" for r in rows))
        register(k,rows,[(v,sum(r["flag"] for r in rows if r["truth"]==v),sum(r["truth"]==v for r in rows)) for v in filtered])
def shopping():
    f="online+shoppers+purchasing+intention+dataset.zip"
    with zipfile.ZipFile(P/f) as z:rows=list(csv.DictReader(io.TextIOWrapper(z.open("online_shoppers_intention.csv"))))
    assert len(rows)==12330
    src("shop",len(rows),f)
    y=np.array([r["Revenue"]=="TRUE" for r in rows])
    # Fit on earlier months only. No PageValues, bounce or exit feature.
    train=[i for i,r in enumerate(rows) if r["Month"] not in ["Nov","Dec"]]
    test=[i for i,r in enumerate(rows) if r["Month"] in ["Nov","Dec"]]
    x=np.array([[float(r[k]) for k in ("Administrative","Informational","ProductRelated","ProductRelated_Duration")]+[int(r["Weekend"]=="TRUE"),int(r["VisitorType"]=="New_Visitor")] for r in rows])
    model=RandomForestClassifier(n_estimators=160,min_samples_leaf=20,random_state=42,n_jobs=1).fit(x[train],y[train])
    ranked=sorted(zip(test,model.predict_proba(x[test])[:,1]),key=lambda t:-t[1])
    quota=len(test)//10
    selected={i for i,_ in ranked[:quota]}
    for k in ["visitor","season"]:
        items=[]
        for i,p in ranked:
            r=rows[i]
            if k=="visitor" and (not y[i] or r["VisitorType"]=="Other"):continue
            if k=="season" and i not in selected:continue
            items.append(dict(row=i+1,month=r["Month"],visitor=r["VisitorType"],pages=int(r["ProductRelated"]),seconds=round(float(r["ProductRelated_Duration"]),1),rankScore=round(float(p),4),bought=bool(y[i]),selected=i in selected,flag=i not in selected if k=="visitor" else not y[i]))
        field,groups=("visitor",["New_Visitor","Returning_Visitor"]) if k=="visitor" else ("month",["Nov","Dec"])
        register(k,items,[(v,sum(r["flag"] for r in items if r[field]==v),sum(r[field]==v for r in items)) for v in groups],dict(train=len(train),test=len(test),quota=quota))
if __name__=="__main__":
    bank();steel();bikes();math();shopping()
    (OUT/"bench.json").write_text(json.dumps(report,ensure_ascii=False,indent=2))
